import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Globe2,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { BusinessItem } from '../../types';
import { IRAN_PROVINCES_GROUPED } from '../../data/iranGeo';
import {
  extractActiveCitiesWithCounts,
  normalizePersianSearchText,
} from '../../utils/locationGeoLogic';
import { toPersianDigits } from '../../utils/formatters';
import type { GpsDetectionResult } from '../../hooks/useUserLocation';

export const CitySelectorPill: React.FC<{
  selectedCity: string;
  onClick: () => void;
  hasCoords?: boolean;
  compact?: boolean;
  testId?: string;
}> = ({
  selectedCity,
  onClick,
  hasCoords = false,
  compact = false,
  testId = 'city-selector-pill',
}) => {
  const isAll = !selectedCity || selectedCity === 'ALL';
  const label = isAll ? 'همه شهرها' : selectedCity;

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      aria-label={`انتخاب شهر (فعلی: ${label})`}
      className={`inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 hover:border-[#0057FF]/50 text-[#061138] dark:text-white transition-colors cursor-pointer shrink-0 shadow-[0_2px_8px_-4px_rgba(6,17,56,0.08)] ${
        compact ? 'h-9 px-2.5 text-[11px] font-extrabold' : 'h-10 px-3 text-xs font-extrabold'
      }`}
    >
      <MapPin
        className={`w-3.5 h-3.5 shrink-0 ${
          hasCoords || !isAll
            ? 'text-[#0057FF] dark:text-[#38BDF8]'
            : 'text-[#64748B] dark:text-slate-400'
        }`}
      />
      <span className="truncate max-w-[96px]">{label}</span>
      <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
    </button>
  );
};

export const CityPickerModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  selectedCity: string;
  businesses: BusinessItem[];
  onSelectCity: (city: string) => void;
  onRequestGps: () => Promise<GpsDetectionResult>;
  gpsLoading?: boolean;
}> = ({
  isOpen,
  onClose,
  selectedCity,
  businesses,
  onSelectCity,
  onRequestGps,
  gpsLoading = false,
}) => {
  const [search, setSearch] = useState('');
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);

  const activeCities = useMemo(
    () => extractActiveCitiesWithCounts(businesses),
    [businesses]
  );

  const normalizedQuery = normalizePersianSearchText(search);

  const filteredActiveCities = useMemo(() => {
    if (!normalizedQuery) return activeCities;
    return activeCities.filter(
      (c) =>
        normalizePersianSearchText(c.name).includes(normalizedQuery) ||
        normalizePersianSearchText(c.province).includes(normalizedQuery)
    );
  }, [activeCities, normalizedQuery]);

  const filteredProvinceGroups = useMemo(() => {
    return IRAN_PROVINCES_GROUPED.map((group) => {
      const provinceMatch =
        !normalizedQuery ||
        normalizePersianSearchText(group.province).includes(normalizedQuery);
      const cities = provinceMatch
        ? group.cities
        : group.cities.filter((city) =>
            normalizePersianSearchText(city).includes(normalizedQuery)
          );
      return { province: group.province, cities };
    }).filter((g) => g.cities.length > 0);
  }, [normalizedQuery]);

  const activeCountMap = useMemo(() => {
    const map = new Map<string, number>();
    activeCities.forEach((c) => map.set(c.name, c.count));
    return map;
  }, [activeCities]);

  if (!isOpen) return null;

  const handleChoose = (city: string) => {
    onSelectCity(city);
    setGpsFeedback(null);
    setSearch('');
    onClose();
  };

  const handleGps = async () => {
    setGpsFeedback(null);
    const res = await onRequestGps();
    if (res.status === 'granted' && res.city) {
      setSearch('');
      onClose();
    } else if (res.message) {
      setGpsFeedback(res.message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="انتخاب شهر"
      data-testid="city-picker-modal"
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-[#061138]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[440px] max-h-[85vh] bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] border border-[#E8EEF6] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* سرصفحه */}
        <div className="px-5 pt-4 pb-3 border-b border-[#F1F5F9] dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#061138] dark:text-white">
              انتخاب شهر
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
              خدمات حضوری شهر انتخابی + دوره‌های آنلاین کل کشور نمایش داده می‌شوند
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* جستجو و دکمه GPS */}
        <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام شهر یا استان (مثلاً تهران، شیراز، مشهد)..."
              data-testid="city-picker-search-input"
              className="w-full h-11 pr-9 pl-9 rounded-2xl bg-[#F6F8FC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 focus:border-[#0057FF] text-xs font-bold text-[#061138] dark:text-white placeholder:text-[#94A3B8] focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#94A3B8] hover:text-[#475569] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={gpsLoading}
              onClick={() => void handleGps()}
              data-testid="city-picker-gps-btn"
              className="flex-1 h-10 rounded-xl bg-[#EFF6FF] dark:bg-[#0057FF]/15 hover:bg-[#DBEAFE] dark:hover:bg-[#0057FF]/25 border border-[#BFDBFE] dark:border-[#0057FF]/40 text-[#0057FF] dark:text-[#38BDF8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              <span>تشخیص خودکار شهر من</span>
            </button>

            <button
              type="button"
              onClick={() => handleChoose('ALL')}
              data-testid="city-picker-all-btn"
              className={`h-10 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                !selectedCity || selectedCity === 'ALL'
                  ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white'
                  : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-200 hover:border-[#0057FF]/40'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>همه شهرها</span>
            </button>
          </div>

          {gpsFeedback ? (
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
              {gpsFeedback}
            </p>
          ) : null}
        </div>

        {/* لیست قابل اسکرول */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-4">
          {/* شهرهای دارای مرکز فعال */}
          {filteredActiveCities.length > 0 ? (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-extrabold text-[#64748B] dark:text-slate-400 px-1">
                شهرهای دارای مرکز فعال
              </p>
              <div className="flex flex-wrap gap-2">
                {filteredActiveCities.map((c) => {
                  const isSelected = selectedCity === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => handleChoose(c.name)}
                      data-testid={`city-option-${c.name}`}
                      className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white'
                          : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#061138] dark:text-slate-100 hover:border-[#0057FF]/50'
                      }`}
                    >
                      <span>{c.name}</span>
                      <span
                        className={`text-[10.5px] font-bold tabular-nums ${
                          isSelected ? 'text-white/80' : 'text-[#0057FF] dark:text-[#38BDF8]'
                        }`}
                      >
                        ({toPersianDigits(c.count)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* همه ۳۱ استان و شهرهای ایران */}
          <div className="space-y-3">
            <p className="text-[11px] font-extrabold text-[#64748B] dark:text-slate-400 px-1">
              همه استان‌ها و شهرهای ایران
            </p>
            {filteredProvinceGroups.length > 0 ? (
              <div className="space-y-3">
                {filteredProvinceGroups.map((group) => (
                  <div key={group.province} className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#94A3B8] dark:text-slate-500 px-1">
                      استان {group.province}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {group.cities.map((city) => {
                        const isSelected = selectedCity === city;
                        const activeCount = activeCountMap.get(city) || 0;
                        return (
                          <button
                            key={`${group.province}-${city}`}
                            type="button"
                            onClick={() => handleChoose(city)}
                            className={`px-3 py-2 rounded-xl border text-right text-xs font-bold flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#EFF6FF] dark:bg-[#0057FF]/20 border-[#0057FF] text-[#0057FF] dark:text-[#38BDF8]'
                                : 'bg-white dark:bg-slate-900 border-[#E8EEF6] dark:border-slate-800 text-[#061138] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate">{city}</span>
                            {isSelected ? (
                              <Check className="w-3.5 h-3.5 shrink-0" />
                            ) : activeCount > 0 ? (
                              <span className="text-[10px] text-[#0057FF] dark:text-[#38BDF8] tabular-nums shrink-0">
                                {toPersianDigits(activeCount)}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-center text-[#64748B] dark:text-slate-400 py-6">
                شهری با این نام پیدا نشد.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
