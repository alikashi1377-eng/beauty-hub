import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Globe2,
  Loader2,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { BusinessItem } from '../../types';
import { IRAN_PROVINCES_GROUPED } from '../../data/iranGeo';
import {
  extractActiveCitiesWithCounts,
  extractActiveNeighborhoodsWithCounts,
  matchesSelectedCity,
  normalizePersianSearchText,
} from '../../utils/locationGeoLogic';
import { toPersianDigits } from '../../utils/formatters';
import type { GpsDetectionResult } from '../../hooks/useUserLocation';

export const CitySelectorPill: React.FC<{
  selectedCity: string;
  selectedNeighborhood?: string;
  onClick: () => void;
  hasCoords?: boolean;
  compact?: boolean;
  testId?: string;
}> = ({
  selectedCity,
  selectedNeighborhood,
  onClick,
  hasCoords = false,
  compact = false,
  testId = 'city-selector-pill',
}) => {
  const isAllCity = !selectedCity || selectedCity === 'ALL';
  const hasNeighborhood =
    Boolean(selectedNeighborhood) && selectedNeighborhood !== 'ALL';
  const label = isAllCity
    ? 'همه شهرها'
    : hasNeighborhood
      ? `${selectedCity} · ${selectedNeighborhood}`
      : selectedCity;

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      aria-label={`انتخاب شهر و محله (فعلی: ${label})`}
      className={`inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 border border-[#DCE5F2] dark:border-slate-700 hover:border-[#0057FF]/50 hover:bg-[#F8FAFF] dark:hover:bg-slate-800/80 text-[#061138] dark:text-white transition-all cursor-pointer shrink-0 shadow-[0_3px_10px_-5px_rgba(6,17,56,0.12)] ${
        compact
          ? 'h-9 px-3 text-[11px] font-extrabold'
          : 'h-10 px-3.5 text-xs font-extrabold'
      }`}
    >
      <MapPin
        className={`w-3.5 h-3.5 shrink-0 ${
          hasCoords || !isAllCity
            ? 'text-[#0057FF] dark:text-[#38BDF8]'
            : 'text-[#64748B] dark:text-slate-400'
        }`}
      />
      <span className="truncate max-w-[145px] sm:max-w-[180px]">{label}</span>
      <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
    </button>
  );
};

export const CityPickerModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  selectedCity: string;
  selectedNeighborhood?: string;
  businesses: BusinessItem[];
  onSelectCity: (city: string) => void;
  onSelectNeighborhood?: (city: string, neighborhood: string) => void;
  onRequestGps: () => Promise<GpsDetectionResult>;
  gpsLoading?: boolean;
}> = ({
  isOpen,
  onClose,
  selectedCity,
  selectedNeighborhood = 'ALL',
  businesses,
  onSelectCity,
  onSelectNeighborhood,
  onRequestGps,
  gpsLoading = false,
}) => {
  const [search, setSearch] = useState('');
  const [showAllProvinces, setShowAllProvinces] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);

  const activeCities = useMemo(
    () => extractActiveCitiesWithCounts(businesses),
    [businesses]
  );

  const activeNeighborhoods = useMemo(
    () => extractActiveNeighborhoodsWithCounts(businesses, selectedCity),
    [businesses, selectedCity]
  );

  const trimmedSearch = search.trim();
  const normalizedQuery = normalizePersianSearchText(trimmedSearch);

  const filteredActiveCities = useMemo(() => {
    if (!normalizedQuery) return activeCities;
    return activeCities.filter(
      (c) =>
        normalizePersianSearchText(c.name).includes(normalizedQuery) ||
        normalizePersianSearchText(c.province).includes(normalizedQuery)
    );
  }, [activeCities, normalizedQuery]);

  const filteredActiveNeighborhoods = useMemo(() => {
    if (!normalizedQuery) return activeNeighborhoods;
    return extractActiveNeighborhoodsWithCounts(businesses, 'ALL').filter(
      (n) =>
        normalizePersianSearchText(n.name).includes(normalizedQuery) ||
        normalizePersianSearchText(n.city).includes(normalizedQuery)
    );
  }, [activeNeighborhoods, businesses, normalizedQuery]);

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

  const hasExactCityMatch = useMemo(() => {
    if (!normalizedQuery) return true;
    const inActive = activeCities.some(
      (c) => normalizePersianSearchText(c.name) === normalizedQuery
    );
    if (inActive) return true;
    return IRAN_PROVINCES_GROUPED.some((g) =>
      g.cities.some((c) => normalizePersianSearchText(c) === normalizedQuery)
    );
  }, [activeCities, normalizedQuery]);

  const showDirectoryList = Boolean(normalizedQuery) || showAllProvinces;
  const hasAnySearchMatch =
    filteredActiveCities.length > 0 ||
    filteredActiveNeighborhoods.length > 0 ||
    filteredProvinceGroups.length > 0;

  if (!isOpen) return null;

  const handleChooseCity = (city: string) => {
    onSelectCity(city);
    setGpsFeedback(null);
    setSearch('');
    onClose();
  };

  const handleChooseNeighborhood = (city: string, neighborhood: string) => {
    if (onSelectNeighborhood) {
      onSelectNeighborhood(city, neighborhood);
    } else {
      onSelectCity(city);
    }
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

  const isAllCitySelected = !selectedCity || selectedCity === 'ALL';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="انتخاب شهر و محله"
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
              انتخاب شهر و محله
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
              ابتدا شهرها و محله‌های دارای سالن و متخصص فعال نمایش داده می‌شوند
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
              placeholder="جستجوی شهر، محله یا استان (مثلاً اصفهان، درچه، جلفا)..."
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
              onClick={() => handleChooseCity('ALL')}
              data-testid="city-picker-all-btn"
              className={`h-10 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                isAllCitySelected
                  ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white'
                  : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-200 hover:border-[#0057FF]/40'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>همه شهرها</span>
            </button>
          </div>

          {gpsFeedback ? (
            <p className="text-[11px] leading-5 font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
              {gpsFeedback}
            </p>
          ) : null}
        </div>

        {/* لیست قابل اسکرول */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-4">
          {/* ۱. شهرهای دارای سالن و متخصص ثبت‌شده */}
          {filteredActiveCities.length > 0 ? (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-extrabold text-[#061138] dark:text-slate-200 px-1">
                شهرهای دارای سالن و متخصص فعال
              </p>
              <div className="flex flex-wrap gap-2">
                {filteredActiveCities.map((c) => {
                  const isSelected =
                    matchesSelectedCity(c.name, selectedCity) &&
                    !isAllCitySelected &&
                    (!selectedNeighborhood || selectedNeighborhood === 'ALL');
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => handleChooseCity(c.name)}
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
                          isSelected
                            ? 'text-white/80'
                            : 'text-[#0057FF] dark:text-[#38BDF8]'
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

          {/* ۲. محله‌های دارای سالن و متخصص ثبت‌شده */}
          {filteredActiveNeighborhoods.length > 0 ? (
            <div className="space-y-2 pt-1 border-t border-[#F1F5F9] dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 px-1 pt-2">
                <p className="text-[11px] font-extrabold text-[#061138] dark:text-slate-200">
                  محله‌های دارای سالن و متخصص
                  {!normalizedQuery && !isAllCitySelected
                    ? ` در ${selectedCity}`
                    : ''}
                </p>
                {selectedNeighborhood && selectedNeighborhood !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => handleChooseCity(selectedCity)}
                    className="text-[10.5px] font-bold text-[#0057FF] hover:underline cursor-pointer"
                  >
                    همه محله‌ها
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {filteredActiveNeighborhoods.map((n) => {
                  const isSelected =
                    !isAllCitySelected &&
                    matchesSelectedCity(n.city, selectedCity) &&
                    normalizePersianSearchText(selectedNeighborhood) ===
                      normalizePersianSearchText(n.name);
                  return (
                    <button
                      key={`${n.city}-${n.name}`}
                      type="button"
                      onClick={() => handleChooseNeighborhood(n.city, n.name)}
                      data-testid={`neighborhood-option-${n.name}`}
                      className={`px-3 py-1.5 rounded-xl border text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#EFF6FF] dark:bg-[#0057FF]/20 border-[#0057FF] text-[#0057FF] dark:text-[#38BDF8]'
                          : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#334155] dark:text-slate-200 hover:border-[#0057FF]/45 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{n.name}</span>
                      {isAllCitySelected || normalizedQuery ? (
                        <span className="text-[10px] text-[#94A3B8]">
                          · {n.city}
                        </span>
                      ) : null}
                      <span className="text-[10px] text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                        ({toPersianDigits(n.count)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* گزینه انتخاب شهر دلخواه در صورت جستجوی شهر کوچک خارج از لیست */}
          {normalizedQuery.length >= 2 && !hasExactCityMatch ? (
            <button
              type="button"
              onClick={() => handleChooseCity(trimmedSearch)}
              data-testid="city-picker-custom-city-btn"
              className="w-full px-3.5 py-3 rounded-2xl border border-dashed border-[#0057FF]/45 bg-[#EFF6FF]/65 dark:bg-[#0057FF]/10 hover:bg-[#EFF6FF] dark:hover:bg-[#0057FF]/20 text-[#0057FF] dark:text-[#38BDF8] text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="truncate">
                انتخاب «{trimmedSearch}» به‌عنوان شهر من
              </span>
              <Plus className="w-4 h-4 shrink-0" />
            </button>
          ) : null}

          {/* ۳. سایر استان‌ها و شهرهای ایران (پیش‌فرض جمع‌شده، هنگام جستجو خودکار باز می‌شود) */}
          <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 space-y-3">
            {!normalizedQuery ? (
              <button
                type="button"
                onClick={() => setShowAllProvinces((prev) => !prev)}
                className="w-full py-2.5 px-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 hover:bg-[#EFF4FB] dark:hover:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700 text-[#475569] dark:text-slate-300 text-xs font-extrabold flex items-center justify-between cursor-pointer transition-colors"
              >
                <span>سایر شهرها و استان‌های ایران</span>
                {showAllProvinces ? (
                  <ChevronUp className="w-4 h-4 text-[#64748B]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#64748B]" />
                )}
              </button>
            ) : (
              <p className="text-[11px] font-extrabold text-[#64748B] dark:text-slate-400 px-1">
                نتایج در شهرهای ایران
              </p>
            )}

            {showDirectoryList ? (
              filteredProvinceGroups.length > 0 ? (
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
                              onClick={() => handleChooseCity(city)}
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
              ) : !hasAnySearchMatch ? (
                <p className="text-xs text-center text-[#64748B] dark:text-slate-400 py-4 leading-6">
                  این نام در فهرست پیش‌فرض ثبت نشده است؛ از دکمه بالا می‌توانید
                  آن را به‌صورت دلخواه انتخاب کنید.
                </p>
              ) : null
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
