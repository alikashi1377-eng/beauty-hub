import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  ArrowLeft,
  Check,
  Sparkles,
  Gem,
  Scissors,
  Droplets,
  Eye,
  UserCheck,
  Award,
  HeartHandshake,
  CalendarCheck,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Star,
  ChevronDown,
  ChevronLeft,
  ChevronsDown,
  ArrowUpDown,
  Zap,
  MapPin,
  Clock,
  Percent,
  Heart,
  X,
  Gift,
  BookOpen,
  Building2,
  LocateFixed,
  Users,
} from 'lucide-react';
const TIMETO_HERO_SPA_WEBP_URL = '/assets/beauty/timeto-hero-spa.webp';
import { IRAN_CITIES, ISFAHAN_NEIGHBORHOODS } from '../../mocks/sampleData';
import { BusinessType } from '../../types';
import {
  buildSearchQuickSuggestions,
  buildSmartSearchCategories,
  computeCenterTypeCounts,
  doesBusinessMatchSearchCategory,
  extractSearchNeighborhoods,
  filterAndSortSearchBusinesses,
} from '../../utils/searchDiscoveryLogic';
import { useUserLocation } from '../../hooks/useUserLocation';
import {
  CityPickerModal,
  CitySelectorPill,
} from '../../components/common/CityPickerModal';
import {
  formatDistancePersian,
  matchesSelectedCity,
  resolveBusinessDistanceKm,
} from '../../utils/locationGeoLogic';
import {
  computeFairRotationScore,
  formatPriceToman,
  SortOption,
  toPersianDigits,
} from '../../utils/formatters';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import {
  VisualMediaIllustration,
  getBeautyPhotoUrl,
  getSpecialistAvatarUrl,
} from '../../components/ui/VisualMediaIllustration';
import { EmptyState } from '../../components/ui/StateViews';
import {
  BusinessCard,
  ProfessionalCard,
} from '../../components/ui/MarketplaceComponents';
import { isBusinessReadyForPublicDisplay } from '../../components/business/BusinessProfileCompletionWidget';
import { SupportCenterView } from '../../components/public/SupportCenterView';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  FREE_TRIAL_DAYS_QUOTA,
  TIMETO_MONTHLY_PACKAGES,
} from '../../utils/financialEngine';

const CATEGORY_ICON_MAP: Record<string, React.ReactNode> = {
  Sparkles: <Sparkles className="w-4 h-4 text-[#0057FF]" />,
  Gem: <Gem className="w-4 h-4 text-[#0057FF]" />,
  Scissors: <Scissors className="w-4 h-4 text-[#0057FF]" />,
  Droplets: <Droplets className="w-4 h-4 text-[#10B981]" />,
  Eye: <Eye className="w-4 h-4 text-[#0057FF]" />,
  UserCheck: <UserCheck className="w-4 h-4 text-[#334155]" />,
  Award: <Award className="w-4 h-4 text-[#0057FF]" />,
  HeartHandshake: <HeartHandshake className="w-4 h-4 text-[#10B981]" />,
};

export { HomePage } from './HomePage';


/** ۲. صفحه جست‌وجوی هوشمند سالن، کلینیک و متخصص (/search) */
export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    isLoadingInitialData,
    businesses,
    services,
    specialists,
    categories,
    favoriteBusinessIds,
    toggleFavoriteBusiness,
    favoriteSpecialistIds,
    toggleFavoriteSpecialist,
    showToast,
  } = usePrototypeData();

  const {
    selectedCity,
    hasExplicitChoice,
    userCoords,
    gpsStatus,
    selectCity,
    requestGpsLocation,
  } = useUserLocation();
  const [cityPickerOpen, setCityPickerOpen] = useState(false);

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [categoryFilter, setCategoryFilter] = useState<string>(
    searchParams.get('category') ?? 'ALL'
  );
  const [typeFilter, setTypeFilter] = useState<BusinessType | 'ALL'>('ALL');
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<string>(
    searchParams.get('neighborhood') ?? 'ALL'
  );
  const [minServices, setMinServices] = useState<number>(0);
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [topRatedOnly, setTopRatedOnly] = useState<boolean>(false);
  const [openTodayOnly, setOpenTodayOnly] = useState<boolean>(false);
  const [hasDiscountOnly, setHasDiscountOnly] = useState<boolean>(false);
  const [noDepositOnly, setNoDepositOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('category');
    const hoodParam = searchParams.get('neighborhood');
    if (qParam !== null) setQuery(qParam);
    if (catParam !== null) setCategoryFilter(catParam);
    if (hoodParam !== null) setNeighborhoodFilter(hoodParam || 'ALL');
  }, [searchParams]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const cityParam = searchParams.get('city');
    if (cityParam && cityParam.trim() && cityParam !== selectedCity) {
      selectCity(cityParam.trim());
    }
  }, [searchParams, selectedCity, selectCity]);

  const publicReadyBusinesses = React.useMemo(() => {
    return businesses.filter((b) =>
      isBusinessReadyForPublicDisplay({ business: b, services, specialists })
    );
  }, [businesses, services, specialists]);

  // فیلتر دقیق مراکز بر اساس شهر فعال کاربر
  const cityScopedBusinesses = React.useMemo(() => {
    if (!selectedCity || selectedCity === 'ALL') return publicReadyBusinesses;
    return publicReadyBusinesses.filter((b) =>
      matchesSelectedCity(b.city, selectedCity)
    );
  }, [publicReadyBusinesses, selectedCity]);

  const publicReadyBusinessIds = React.useMemo(() => {
    return new Set(cityScopedBusinesses.flatMap((b) => [b.id, b.slug]));
  }, [cityScopedBusinesses]);

  // استخراج محله‌های واقعی مراکز فعال در شهر انتخاب‌شده
  const availableNeighborhoods = React.useMemo(
    () => extractSearchNeighborhoods(cityScopedBusinesses),
    [cityScopedBusinesses]
  );

  // مرتب‌سازی هوشمند نوار لاین‌های خدماتی (بر اساس شهر فعال)
  const smartCategories = React.useMemo(
    () =>
      buildSmartSearchCategories(
        categories,
        cityScopedBusinesses,
        services,
        specialists
      ),
    [categories, cityScopedBusinesses, services, specialists]
  );

  // شمارش زنده مراکز به تفکیک نوع مرکز با لحاظ سایر فیلترها
  const centerTypeCounts = React.useMemo(
    () =>
      computeCenterTypeCounts(cityScopedBusinesses, services, specialists, {
        query,
        city: selectedCity,
        categorySlug: categoryFilter,
        neighborhood: neighborhoodFilter,
        minServices,
        verifiedOnly,
        topRatedOnly,
        openTodayOnly,
        hasDiscountOnly,
        noDepositOnly,
      }),
    [
      cityScopedBusinesses,
      services,
      specialists,
      query,
      selectedCity,
      categoryFilter,
      neighborhoodFilter,
      minServices,
      verifiedOnly,
      topRatedOnly,
      openTodayOnly,
      hasDiscountOnly,
      noDepositOnly,
    ]
  );

  // فیلتر و مرتب‌سازی جامع و خدمت‌محور (همراه با شهر و فاصله GPS)
  const finalFiltered = React.useMemo(
    () =>
      filterAndSortSearchBusinesses({
        businesses: cityScopedBusinesses,
        services,
        specialists,
        filters: {
          query,
          city: selectedCity,
          categorySlug: categoryFilter,
          type: typeFilter,
          neighborhood: neighborhoodFilter,
          minServices,
          verifiedOnly,
          topRatedOnly,
          openTodayOnly,
          hasDiscountOnly,
          noDepositOnly,
          userCoords,
          sortBy,
        },
      }),
    [
      cityScopedBusinesses,
      services,
      specialists,
      query,
      selectedCity,
      categoryFilter,
      typeFilter,
      neighborhoodFilter,
      minServices,
      verifiedOnly,
      topRatedOnly,
      openTodayOnly,
      hasDiscountOnly,
      noDepositOnly,
      userCoords,
      sortBy,
    ]
  );

  // پیشنهادهای سریع هوشمند مرتبط با شهر فعال
  const quickSuggestions = React.useMemo(
    () =>
      buildSearchQuickSuggestions({
        query,
        businesses: cityScopedBusinesses,
        services,
        specialists,
        neighborhoods: availableNeighborhoods,
      }),
    [
      query,
      cityScopedBusinesses,
      services,
      specialists,
      availableNeighborhoods,
    ]
  );

  // متخصصان همخوان با جست‌وجو یا لاین انتخاب‌شده
  const normalizedQ = query.trim().toLowerCase();
  const matchedSpecialistsInSearch = React.useMemo(() => {
    if (!normalizedQ && categoryFilter === 'ALL') return [];
    const matchingBizMap = new Map(
      publicReadyBusinesses.map((b) => [b.id, b])
    );
    return specialists.filter((sp) => {
      if (sp.isActive === false || !publicReadyBusinessIds.has(sp.businessId)) {
        return false;
      }
      const hostBiz = matchingBizMap.get(sp.businessId);
      if (
        neighborhoodFilter !== 'ALL' &&
        hostBiz &&
        !(hostBiz.neighborhood || '').includes(neighborhoodFilter)
      ) {
        return false;
      }
      const matchesQ =
        !normalizedQ ||
        sp.fullName.toLowerCase().includes(normalizedQ) ||
        sp.roleTitle.toLowerCase().includes(normalizedQ) ||
        sp.specialties.some((s) => s.toLowerCase().includes(normalizedQ));
      if (!matchesQ) return false;
      if (categoryFilter === 'ALL') return true;
      return hostBiz
        ? doesBusinessMatchSearchCategory(
            hostBiz,
            categoryFilter,
            services,
            specialists
          )
        : false;
    });
  }, [
    normalizedQ,
    categoryFilter,
    neighborhoodFilter,
    specialists,
    publicReadyBusinesses,
    publicReadyBusinessIds,
    services,
  ]);

  const advancedFiltersCount =
    (neighborhoodFilter !== 'ALL' ? 1 : 0) +
    (minServices > 0 ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (topRatedOnly ? 1 : 0) +
    (openTodayOnly ? 1 : 0) +
    (hasDiscountOnly ? 1 : 0) +
    (noDepositOnly ? 1 : 0);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    categoryFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    advancedFiltersCount > 0;

  const handleResetFilters = () => {
    setQuery('');
    setTypeFilter('ALL');
    setCategoryFilter('ALL');
    setNeighborhoodFilter('ALL');
    setMinServices(0);
    setVerifiedOnly(false);
    setTopRatedOnly(false);
    setOpenTodayOnly(false);
    setHasDiscountOnly(false);
    setNoDepositOnly(false);
    setSortBy('recommended');
    setSearchParams({});
  };

  const handleSelectSort = async (nextSort: SortOption) => {
    if (nextSort === 'distance_asc' && !userCoords) {
      const res = await requestGpsLocation({
        autoSelectCity: !hasExplicitChoice,
        businesses: publicReadyBusinesses,
      });
      if (res.status === 'granted') {
        setSortBy('distance_asc');
        showToast(
          res.city
            ? `مرتب‌سازی بر اساس نزدیکی در «${res.city}» فعال شد.`
            : 'مراکز بر اساس فاصله مرتب شدند.',
          'success'
        );
      } else if (res.message) {
        showToast(res.message, 'warning');
      }
      return;
    }
    setSortBy(nextSort);
  };

  const selectedCategoryTitle = React.useMemo(() => {
    if (categoryFilter === 'ALL') return '';
    return (
      smartCategories.find((c) => c.slug === categoryFilter)?.title ||
      categoryFilter
    );
  }, [categoryFilter, smartCategories]);

  const CENTER_TYPE_TABS: Array<{ id: BusinessType | 'ALL'; label: string }> = [
    { id: 'ALL', label: 'همه مراکز' },
    { id: BusinessType.WomenSalon, label: 'سالن بانوان' },
    { id: BusinessType.BeautyClinic, label: 'کلینیک زیبایی' },
    { id: BusinessType.MenBarbershop, label: 'پیرایش آقایان' },
    { id: BusinessType.IndependentSpecialist, label: 'متخصصان مستقل' },
  ];

  const SORT_OPTIONS: Array<{ id: SortOption; label: string }> = [
    { id: 'recommended', label: 'پیشنهادی' },
    { id: 'distance_asc', label: 'نزدیک‌ترین' },
    { id: 'services_desc', label: 'بیشترین خدمات' },
    { id: 'rating_desc', label: 'بالاترین امتیاز' },
    { id: 'reviews_desc', label: 'پرنظرترین' },
  ];

  return (
    <div className="space-y-4">
      {/* ۱. باکس جست‌وجوی هوشمند + سوئیچر مستقیم نوع مرکز + پنل فیلترهای کاربردی (بدون فیلتر قیمت) */}
      <div
        ref={searchBoxRef}
        data-testid="search-discovery-header"
        className="bg-white p-3 sm:p-4 rounded-2xl border border-[#CBD5E1] shadow-xs space-y-3"
      >
        <div className="relative flex flex-wrap sm:flex-nowrap items-center gap-2">
          <CitySelectorPill
            selectedCity={selectedCity}
            hasCoords={Boolean(userCoords)}
            onClick={() => setCityPickerOpen(true)}
            testId="search-city-selector-pill"
          />
          <div className="flex-1 min-w-[180px] flex items-center gap-2.5 px-3.5 min-h-[44px] rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] focus-within:border-[#0057FF] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0057FF]/10 transition-all">
            <Search className="w-4 h-4 text-[#0057FF] shrink-0" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchFocused(false);
              }}
              placeholder="جست‌وجوی خدمت، سالن، کلینیک یا محله..."
              aria-label="جست‌وجوی خدمت، سالن، کلینیک زیبایی، متخصص یا محله"
              className="w-full py-2 text-xs sm:text-sm font-medium text-[#061138] placeholder:text-[#64748B] bg-transparent focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="پاک کردن عبارت جست‌وجو"
                className="p-1.5 rounded-lg hover:bg-[#E2E8F0] text-[#64748B] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {/* دکمه واضح فیلترها با شمارنده فیلتر فعال */}
          <button
            type="button"
            onClick={() => {
              setFiltersOpen((p) => !p);
              setSearchFocused(false);
            }}
            aria-expanded={filtersOpen}
            aria-controls="search-advanced-filters-panel"
            data-testid="search-filters-toggle-btn"
            className={`min-h-[44px] px-3.5 rounded-xl border inline-flex items-center justify-center gap-2 shrink-0 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filtersOpen || advancedFiltersCount > 0
                ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-2xs'
                : 'bg-white text-[#061138] border-[#CBD5E1] hover:border-[#0057FF] hover:text-[#0057FF]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>فیلترها</span>
            {advancedFiltersCount > 0 ? (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#0057FF] text-[10px] font-black tabular-nums">
                {toPersianDigits(advancedFiltersCount)}
              </span>
            ) : null}
          </button>

          {/* منوی پیشنهادهای سریع و زنده بر اساس خدمات، محله‌ها و مراکز واقعی */}
          {searchFocused && quickSuggestions.length > 0 ? (
            <div
              data-testid="search-quick-suggestions"
              className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-white rounded-2xl border border-[#CBD5E1] shadow-lg p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between px-2 pt-0.5 pb-1 text-[11px] font-bold text-[#64748B]">
                <span>
                  {query.trim()
                    ? 'نتایج سریع مرتبط'
                    : 'جست‌وجوهای پرتقاضا و محله‌های فعال'}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchFocused(false)}
                  className="text-[#64748B] hover:text-[#061138] cursor-pointer"
                >
                  بستن
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {quickSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSearchFocused(false);
                      if (item.profilePath) {
                        navigate(item.profilePath);
                        return;
                      }
                      if (item.neighborhoodValue) {
                        setNeighborhoodFilter(item.neighborhoodValue);
                        return;
                      }
                      setQuery(item.queryValue);
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#F1F5F9] text-right transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {item.kind === 'neighborhood' ? (
                        <MapPin className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                      ) : item.kind === 'specialist' ? (
                        <UserCheck className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                      ) : (
                        <Search className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                      )}
                      <span className="text-xs font-bold text-[#061138] truncate">
                        {item.label}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#64748B] shrink-0 tabular-nums">
                      {toPersianDigits(item.sublabel)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* نوار انتخاب مستقیم نوع مرکز (بدون نیاز به باز کردن منوی مخفی) */}
        <div
          role="group"
          aria-label="فیلتر نوع مرکز"
          className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] overflow-x-auto no-scrollbar"
        >
          {CENTER_TYPE_TABS.map((tab) => {
            const count = centerTypeCounts[tab.id] ?? 0;
            const isSelected = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setTypeFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white text-[#0057FF] shadow-2xs'
                    : count === 0
                    ? 'text-[#94A3B8] hover:text-[#475569]'
                    : 'text-[#475569] hover:text-[#061138]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    isSelected ? 'text-[#0057FF]/80' : 'text-[#64748B]'
                  }`}
                >
                  ({toPersianDigits(count)})
                </span>
              </button>
            );
          })}
        </div>

        {/* پنل فیلترهای کاربردی (محله، تعداد خدمات فعال، تاییدشده و امتیاز بالا — جایگزین فیلتر قیمت) */}
        {filtersOpen ? (
          <div
            id="search-advanced-filters-panel"
            data-testid="search-advanced-filters-panel"
            className="pt-3 border-t border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-3 gap-4 items-start"
          >
            {/* ۱. فیلتر محدوده / محله */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#061138]">
                  محدوده و محله
                </span>
                {neighborhoodFilter !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => setNeighborhoodFilter('ALL')}
                    className="text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer"
                  >
                    همه محله‌ها
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  aria-pressed={neighborhoodFilter === 'ALL'}
                  onClick={() => setNeighborhoodFilter('ALL')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    neighborhoodFilter === 'ALL'
                      ? 'bg-[#0057FF] text-white'
                      : 'bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  همه محله‌ها
                </button>
                {availableNeighborhoods.map((nb) => {
                  const isActive = neighborhoodFilter === nb.name;
                  return (
                    <button
                      key={nb.name}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        setNeighborhoodFilter(isActive ? 'ALL' : nb.name)
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0057FF] text-white'
                          : 'bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] hover:border-[#0057FF]'
                      }`}
                    >
                      <span>{nb.name}</span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          isActive ? 'text-white/85' : 'text-[#64748B]'
                        }`}
                      >
                        ({toPersianDigits(nb.count)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ۲. فیلتر تنوع و تعداد خدمات فعال */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-[#061138]">
                حداقل تعداد خدمات فعال
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] flex-wrap">
                {[
                  { value: 0, label: 'همه' },
                  { value: 2, label: '۲+ خدمت' },
                  { value: 3, label: '۳+ خدمت' },
                  { value: 4, label: '۴+ خدمت' },
                ].map((opt) => {
                  const isActive = minServices === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setMinServices(opt.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                        isActive
                          ? 'bg-white text-[#0057FF] shadow-2xs'
                          : 'text-[#475569] hover:text-[#061138]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ۳. فیلترهای سریع کیفیت و اعتبار */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-[#061138]">
                اولویت‌های انتخاب
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  aria-pressed={verifiedOnly}
                  onClick={() => setVerifiedOnly((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors cursor-pointer ${
                    verifiedOnly
                      ? 'bg-[#ECFDF5] text-[#047857] border-[#10B981]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>فقط مراکز تاییدشده</span>
                </button>

                <button
                  type="button"
                  aria-pressed={topRatedOnly}
                  onClick={() => setTopRatedOnly((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors cursor-pointer ${
                    topRatedOnly
                      ? 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  <Star className="w-3.5 h-3.5 shrink-0" />
                  <span>امتیاز ۴.۸ به بالا</span>
                </button>

                <button
                  type="button"
                  aria-pressed={openTodayOnly}
                  onClick={() => setOpenTodayOnly((v) => !v)}
                  data-testid="search-filter-open-today"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors cursor-pointer ${
                    openTodayOnly
                      ? 'bg-[#EFF6FF] text-[#0057FF] border-[#0057FF]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>امروز باز</span>
                </button>

                <button
                  type="button"
                  aria-pressed={hasDiscountOnly}
                  onClick={() => setHasDiscountOnly((v) => !v)}
                  data-testid="search-filter-discount"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors cursor-pointer ${
                    hasDiscountOnly
                      ? 'bg-[#FDF2F8] text-[#BE185D] border-[#EC4899]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  <Percent className="w-3.5 h-3.5 shrink-0" />
                  <span>تخفیف و پکیج</span>
                </button>

                <button
                  type="button"
                  aria-pressed={noDepositOnly}
                  onClick={() => setNoDepositOnly((v) => !v)}
                  data-testid="search-filter-no-deposit"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors cursor-pointer ${
                    noDepositOnly
                      ? 'bg-[#ECFDF5] text-[#047857] border-[#10B981]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>بدون بیعانه</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* ۲. نوار افقی هوشمند لاین‌های خدماتی (مراکز دارای سرویس فعال در اولویت + شمارنده شفاف) */}
      <div
        role="group"
        aria-label="لاین‌های خدماتی"
        data-testid="search-service-lines-strip"
        className="flex items-center gap-2 overflow-x-auto py-0.5 no-scrollbar"
      >
        <button
          type="button"
          aria-pressed={categoryFilter === 'ALL'}
          onClick={() => setCategoryFilter('ALL')}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-1.5 border shrink-0 ${
            categoryFilter === 'ALL'
              ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-2xs'
              : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF]'
          }`}
        >
          <span>همه لاین‌ها</span>
          <span
            className={`text-[11px] font-bold tabular-nums ${
              categoryFilter === 'ALL' ? 'text-white/85' : 'text-[#64748B]'
            }`}
          >
            ({toPersianDigits(publicReadyBusinesses.length)})
          </span>
        </button>

        {smartCategories.map((cat) => {
          const isSelected = categoryFilter === cat.slug;
          const isEmpty = cat.count === 0;
          return (
            <button
              key={cat.slug}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setCategoryFilter(isSelected ? 'ALL' : cat.slug)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-1.5 border shrink-0 ${
                isSelected
                  ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-2xs'
                  : isEmpty
                  ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] hover:border-[#CBD5E1] hover:text-[#475569]'
                  : 'bg-white border-[#CBD5E1] text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF]'
              }`}
            >
              <span>{cat.title}</span>
              {cat.count > 0 ? (
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    isSelected ? 'text-white/85' : 'text-[#64748B]'
                  }`}
                >
                  {toPersianDigits(cat.count)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* ۳. نوار وضعیت نتایج + فیلترهای فعال + مرتب‌سازی خدمت‌محور + کارت‌ها */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5 text-xs text-[#64748B]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[#475569]">
              نمایش{' '}
              <strong className="font-extrabold text-[#061138] tabular-nums">
                {toPersianDigits(finalFiltered.length)}
              </strong>{' '}
              مرکز فعال
            </span>

            {/* برچسب‌های قابل حذف تک‌تک برای فیلترهای فعال */}
            {categoryFilter !== 'ALL' ? (
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] hover:text-[#061138] cursor-pointer"
              >
                <span>لاین: {selectedCategoryTitle}</span>
                <X className="w-3 h-3" />
              </button>
            ) : null}
            {neighborhoodFilter !== 'ALL' ? (
              <button
                type="button"
                onClick={() => setNeighborhoodFilter('ALL')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] hover:text-[#061138] cursor-pointer"
              >
                <span>محله: {neighborhoodFilter}</span>
                <X className="w-3 h-3" />
              </button>
            ) : null}
            {minServices > 0 ? (
              <button
                type="button"
                onClick={() => setMinServices(0)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] hover:text-[#061138] cursor-pointer tabular-nums"
              >
                <span>{toPersianDigits(minServices)}+ خدمت فعال</span>
                <X className="w-3 h-3" />
              </button>
            ) : null}
            {verifiedOnly ? (
              <button
                type="button"
                onClick={() => setVerifiedOnly(false)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857] hover:text-[#061138] cursor-pointer"
              >
                <span>مراکز تاییدشده</span>
                <X className="w-3 h-3" />
              </button>
            ) : null}
            {topRatedOnly ? (
              <button
                type="button"
                onClick={() => setTopRatedOnly(false)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309] hover:text-[#061138] cursor-pointer"
              >
                <span>امتیاز ۴.۸+</span>
                <X className="w-3 h-3" />
              </button>
            ) : null}
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[11px] font-extrabold text-[#475569] hover:text-[#0057FF] underline underline-offset-4 cursor-pointer"
              >
                پاک کردن همه
              </button>
            ) : null}
          </div>

          {/* کنترل مرتب‌سازی خدمت‌محور (سگمنت ۱-کلیکی در دسکتاپ + انتخابگر جمع‌وجور در موبایل) */}
          <div data-testid="search-sort-control" className="shrink-0">
            <div
              role="group"
              aria-label="مرتب‌سازی نتایج"
              className="hidden md:inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#CBD5E1] shadow-2xs"
            >
              <span className="inline-flex items-center gap-1 px-2 text-[11px] font-bold text-[#64748B]">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>مرتب‌سازی:</span>
              </span>
              {SORT_OPTIONS.map((opt) => {
                const isSelected = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={opt.id === 'distance_asc' && gpsStatus === 'loading'}
                    onClick={() => void handleSelectSort(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60 ${
                      isSelected
                        ? 'bg-[#0057FF] text-white'
                        : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#061138]'
                    }`}
                  >
                    {opt.id === 'distance_asc' ? (
                      <LocateFixed className="w-3.5 h-3.5" />
                    ) : null}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="md:hidden inline-flex items-center gap-1.5 px-2.5 min-h-[38px] rounded-xl bg-white border border-[#CBD5E1] text-[#061138] shadow-2xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
              <select
                id="sort-select"
                aria-label="مرتب‌سازی نتایج"
                value={sortBy}
                onChange={(e) => void handleSelectSort(e.target.value as SortOption)}
                className="bg-transparent text-xs font-extrabold text-[#061138] focus:outline-none cursor-pointer"
              >
                <option value="recommended">پیشنهادی</option>
                <option value="distance_asc">نزدیک‌ترین به من (GPS)</option>
                <option value="services_desc">بیشترین تنوع خدمات</option>
                <option value="rating_desc">بالاترین امتیاز</option>
                <option value="reviews_desc">پرنظرترین مراکز</option>
              </select>
            </div>
          </div>
        </div>

        {matchedSpecialistsInSearch.length > 0 ? (
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#1E1B2E]">
              متخصصان مرتبط با جست‌وجوی شما (
              {toPersianDigits(matchedSpecialistsInSearch.length)})
            </h3>
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 lg:grid-cols-4 no-scrollbar">
              {matchedSpecialistsInSearch.map((sp) => (
                <div
                  key={sp.id}
                  className="w-[215px] sm:w-auto shrink-0 snap-start"
                >
                  <ProfessionalCard
                    specialist={sp}
                    isFavorite={favoriteSpecialistIds.includes(sp.id)}
                    onToggleFavorite={toggleFavoriteSpecialist}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {isLoadingInitialData && finalFiltered.length === 0 ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse"
            aria-label="در حال بارگذاری مراکز زیبایی"
          >
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl bg-white border border-[#E2E8F0]"
              />
            ))}
          </div>
        ) : finalFiltered.length === 0 ? (
          <EmptyState
            title={
              selectedCity &&
              selectedCity !== 'ALL' &&
              cityScopedBusinesses.length === 0
                ? `هنوز در شهر ${selectedCity} مرکز فعالی ثبت نشده است`
                : 'مرکزی مطابق با فیلترهای انتخابی شما یافت نشد'
            }
            description={
              selectedCity &&
              selectedCity !== 'ALL' &&
              cityScopedBusinesses.length === 0
                ? 'می‌توانید شهر دیگری را انتخاب کنید، همه شهرها را ببینید یا دوره‌های آنلاین کل کشور را در داشبورد مشاهده کنید.'
                : 'با برداشتن یکی از فیلترها یا انتخاب «همه لاین‌ها» می‌توانید تمام مراکز فعال را ببینید.'
            }
            actionLabel={
              selectedCity &&
              selectedCity !== 'ALL' &&
              cityScopedBusinesses.length === 0
                ? 'انتخاب شهر دیگر'
                : 'نمایش همه مراکز'
            }
            onAction={
              selectedCity &&
              selectedCity !== 'ALL' &&
              cityScopedBusinesses.length === 0
                ? () => setCityPickerOpen(true)
                : handleResetFilters
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {finalFiltered.map((biz) => {
              const distKm =
                sortBy === 'distance_asc'
                  ? resolveBusinessDistanceKm(biz, userCoords)
                  : null;
              return (
                <div key={biz.id} className="space-y-1">
                  <BusinessCard
                    business={biz}
                    compact
                    isFavorite={favoriteBusinessIds.includes(biz.id)}
                    onToggleFavorite={toggleFavoriteBusiness}
                  />
                  {distKm !== null ? (
                    <p className="px-2 text-[11px] font-bold text-[#0057FF] inline-flex items-center gap-1 tabular-nums">
                      <LocateFixed className="w-3 h-3" />
                      <span>فاصله تقریبی: {formatDistancePersian(distKm)}</span>
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CityPickerModal
        isOpen={cityPickerOpen}
        onClose={() => setCityPickerOpen(false)}
        selectedCity={selectedCity}
        selectedNeighborhood={neighborhoodFilter}
        businesses={publicReadyBusinesses}
        onSelectCity={(city) => {
          selectCity(city);
          setNeighborhoodFilter('ALL');
          if (city && city !== 'ALL') {
            showToast(`شهر فعال روی «${city}» تنظیم شد.`, 'info');
          } else {
            showToast('مراکز همه شهرهای فعال نمایش داده می‌شوند.', 'info');
          }
        }}
        onSelectNeighborhood={(city, neighborhood) => {
          selectCity(city);
          setNeighborhoodFilter(neighborhood);
          showToast(`محله «${neighborhood}» در ${city} انتخاب شد.`, 'info');
        }}
        onRequestGps={async () => {
          const res = await requestGpsLocation({
            autoSelectCity: true,
            businesses: publicReadyBusinesses,
          });
          if (res.status === 'granted' && res.city) {
            setNeighborhoodFilter('ALL');
            showToast(`شهر شما به‌صورت خودکار روی «${res.city}» تنظیم شد.`, 'success');
          }
          return res;
        }}
        gpsLoading={gpsStatus === 'loading'}
      />
    </div>
  );
};

/** ۳. صفحه دسته‌بندی خدمات (/categories) — طراحی جمع‌وجور ۲ ستونه در موبایل */
export const CategoriesPage: React.FC = () => {
  const { categories } = usePrototypeData();

  return (
    <div className="space-y-5 sm:space-y-7">
      <PageHeader
        kicker="طبقه‌بندی خدمات زیبایی"
        title="دسته‌بندی‌های خدمات زیبایی، عروس، داماد و پیرایش"
        subtitle="لاین خدمتی مورد نظر خود را انتخاب کنید تا سالن‌ها و متخصصان فعال آن حوزه را ببینید."
        breadcrumbs={[
          { label: 'صفحه اصلی', href: '/' },
          { label: 'دسته‌بندی خدمات' },
        ]}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
        {categories.map((category) => {
          const catImg = getBeautyPhotoUrl(category.title, category.subtitle);
          return (
            <Link
              key={category.id}
              to={`/search?category=${category.slug}`}
              className="group rounded-2xl sm:rounded-3xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] shadow-2xs hover:shadow-md overflow-hidden flex flex-col justify-between transition-all"
            >
              {/* تصویر تمیز بدون شلوغی نوشته روی عکس */}
              <div className="relative h-24 sm:h-32 overflow-hidden bg-[#E0ECFF]">
                <img
                  src={catImg}
                  alt={category.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-[10px] font-extrabold text-[#0057FF] tabular-nums shadow-2xs">
                  {toPersianDigits(category.serviceCount)} خدمت
                </span>
              </div>

              {/* عنوان و آیکون خوانا روی پس‌زمینه سفید پایین کارت */}
              <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2 bg-white">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-[#EFF6FF] border border-[#CBD5E1] text-[#0057FF] flex items-center justify-center shrink-0">
                      {CATEGORY_ICON_MAP[category.iconName] ?? (
                        <Sparkles className="w-3.5 h-3.5 text-[#0057FF]" />
                      )}
                    </span>
                    <h2 className="text-xs sm:text-sm font-black text-[#061138] group-hover:text-[#0057FF] transition-colors leading-snug">
                      {category.title}
                    </h2>
                  </div>
                  <p className="hidden sm:block text-xs text-[#475569] line-clamp-2 leading-relaxed">
                    {category.subtitle}
                  </p>
                </div>

                <div className="pt-1.5 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] font-extrabold text-[#0057FF]">
                  <span>مشاهده سالن‌ها</span>
                  <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

/** ۴. صفحه شرایط همکاری و تعرفه پکیج‌های ماهانه ویژه سالن‌داران و متخصصان (/pricing) */
export const PricingPage: React.FC = () => {
  return (
    <div dir="rtl" className="bg-white min-h-[70vh]">
      {/* هدر مدرن تعرفه‌ها */}
      <section className="bg-[#F3F6FC] border-b border-[#E6ECF7] pt-10 pb-10 sm:pt-14 sm:pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-4">
          <nav
            aria-label="مسیر صفحه"
            className="flex items-center gap-2 text-xs text-[#64748B]"
          >
            <Link to="/" className="hover:text-[#0057FF] transition-colors">
              صفحه اصلی
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#061138] font-bold">تعرفه‌ها و اشتراک‌ها</span>
          </nav>

          <div className="space-y-2.5 max-w-3xl">
            <p className="text-xs font-extrabold text-[#0057FF]">
              ویژه متخصصان مستقل، مدیران سالن و مراکز لیزر · کارمزد ۰٪ از نوبت‌ها
            </p>
            <h1 className="text-2xl sm:text-4xl font-black text-[#061138] leading-tight tracking-tight">
              شروع با {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت رایگان در{' '}
              {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز اول
            </h1>
            <p className="text-sm sm:text-[15px] text-[#475569] leading-7">
              در تایم‌تو هیچ کارمزد درصدی از خدمات و بیعانه شما کسر نمی‌شود. پس از
              تکمیل پروفایل، ابتدا رایگان شروع کنید و سپس با یکی از پکیج‌های شفاف
              ماهانه، ۱۰۰٪ درآمد نوبت‌های خود را حفظ نمایید.
            </p>
          </div>
        </div>
      </section>

      <div className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-12">
          {/* کارت هدیه شروع بدون ریسک */}
          <div className="rounded-3xl border border-[#C7DBFF] bg-[#F4F8FF] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-[#0057FF] text-white flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-[#0057FF]">
                  هدیه شروع فعالیت در تایم‌تو
                </p>
                <h2 className="text-base sm:text-lg font-black text-[#061138]">
                  {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت آنلاین کاملاً رایگان
                  طی {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز اول — بدون کارت بانکی
                </h2>
                <p className="text-xs sm:text-sm text-[#475569] leading-6">
                  همه امکانات تقویم، بیعانه و پیامک یادآوری دوطرفه از روز اول برای
                  شما فعال است تا در عمل نتیجه را ببینید.
                </p>
              </div>
            </div>
            <Link
              to="/business/register"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
            >
              <span>شروع رایگان کسب‌وکار</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          {/* ۳ اصل شفافیت مالی تایم‌تو */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                ابتدا تست کنید، سپس اشتراک بگیرید
              </h2>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-6">
                تا {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز یا تکمیل{' '}
                {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت اول بدون هیچ هزینه‌ای
                از تمامی ابزارهای نوبت‌دهی آنلاین استفاده کنید.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                کارمزد ۰٪ از بیعانه و خدمات
              </h2>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-6">
                برخلاف پلتفرم‌های کمیسیونی، ۱۰۰٪ بیعانه پایه مشتری بدون کسر حتی
                یک ریال کمیسیون مستقیم به کیف پول سالن شما واریز می‌شود.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#F3F6FC] text-[#061138] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                تسویه منظم هفتگی شبا (پایا)
              </h2>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-6">
                پس از انجام نوبت مشتری، کل بیعانه‌های جمع‌شده در سیکل هفتگی شنبه‌ها
                به‌صورت خودکار به شماره شبای ثبت‌شده شما واریز می‌گردد.
              </p>
            </div>
          </div>

          {/* کارت‌های ۳ پکیج واقعی اشتراک ماهانه تایم‌تو */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-[#061138]">
                پکیج‌های اشتراک ماهانه تایم‌تو
              </h2>
              <p className="text-xs text-[#64748B]">
                بدون تعهد بلندمدت · قابل ارتقا در هر زمان
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {TIMETO_MONTHLY_PACKAGES.map((pkg, idx) => {
                const isRecommended = idx === 1;
                return (
                  <div
                    key={pkg.id}
                    className={`rounded-3xl p-6 flex flex-col justify-between gap-6 border transition-all ${
                      isRecommended
                        ? 'border-[#0057FF] bg-white shadow-[0_16px_40px_-20px_rgba(0,87,255,0.28)]'
                        : 'border-[#E2E8F0] bg-[#FAFCFF]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-black text-[#061138]">
                            {pkg.name}
                          </h3>
                          {isRecommended ? (
                            <span className="text-[11px] font-extrabold text-[#0057FF] whitespace-nowrap shrink-0">
                              پیشنهاد محبوب
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs font-bold text-[#0057FF] tabular-nums">
                          {pkg.staffLimitLabel} · {pkg.monthlyBookingCapLabel}
                        </p>
                      </div>

                      <p className="text-xs text-[#475569] leading-6">
                        {pkg.audience}
                      </p>

                      <div className="pt-2 pb-4 border-b border-[#E2E8F0] tabular-nums">
                        <span className="text-2xl sm:text-3xl font-black text-[#061138]">
                          {toPersianDigits(
                            pkg.monthlyPriceToman.toLocaleString('en-US')
                          )}
                        </span>
                        <span className="text-xs font-bold text-[#64748B] mr-1.5">
                          تومان / ماهانه
                        </span>
                        <span className="block text-xs font-bold text-[#059669] mt-1.5">
                          همراه با {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت
                          هدیه ({toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز) · کارمزد
                          ۰٪
                        </span>
                      </div>

                      <ul className="space-y-2.5">
                        {pkg.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-2.5 text-xs text-[#334155] leading-5"
                          >
                            <Check className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      to="/business/register"
                      className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                        isRecommended
                          ? 'bg-[#0057FF] hover:bg-[#061138] text-white'
                          : 'bg-[#061138] hover:bg-[#0057FF] text-white'
                      }`}
                    >
                      <span>شروع رایگان و انتخاب پکیج</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>

          {/* جایگاه‌های تبلیغاتی ۷ و ۱۴ روزه */}
          <div className="rounded-3xl bg-[#061138] text-white p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold text-[#60A5FA]">
                  جایگاه‌های تبلیغاتی ۷ و ۱۴ روزه · گردش منصفانه ویترین
                </p>
                <h2 className="text-lg sm:text-2xl font-black text-white leading-snug">
                  بنر صفحه اول و صدر نتایج جست‌وجو با تخفیف ویژه مشترکین
                </h2>
              </div>
              <Link
                to="/app/sponsored"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#1D6BFF] text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
              >
                <span>پنل تبلیغات سالن</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-5 rounded-2xl bg-white/[0.06] border border-white/10 space-y-2">
                <p className="text-[11px] font-extrabold text-[#60A5FA]">
                  صدرنشینی در جست‌وجو
                </p>
                <h3 className="text-sm font-black text-white">
                  پین در ردیف اول نتایج جست‌وجو
                </h3>
                <p className="text-slate-300 leading-6">
                  نمایش تضمینی سالن شما در بالای فهرست جست‌وجوی خدمات و محله‌ها به
                  مدت ۷ یا ۱۴ روز.
                </p>
                <p className="font-extrabold text-white pt-1.5 tabular-nums">
                  ۵۹۰,۰۰۰ تومان (۷ روز) · ۹۹۰,۰۰۰ تومان (۱۴ روز)
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white/[0.06] border border-white/10 space-y-2">
                <p className="text-[11px] font-extrabold text-[#60A5FA]">
                  ویترین صفحه اول
                </p>
                <h3 className="text-sm font-black text-white">
                  بنر اختصاصی در صفحه اصلی تایم‌تو
                </h3>
                <p className="text-slate-300 leading-6">
                  قرارگیری بنر تصویری سالن شما در بخش پیشنهادهای ویژه رزرو آنلاین به
                  مدت ۱ یا ۲ هفته.
                </p>
                <p className="font-extrabold text-white pt-1.5 tabular-nums">
                  ۸۹۰,۰۰۰ تومان (۷ روز) · ۱,۴۹۰,۰۰۰ تومان (۱۴ روز)
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white/[0.06] border border-white/10 space-y-2">
                <p className="text-[11px] font-extrabold text-[#FBBF24]">
                  پکیج ترکیبی VIP
                </p>
                <h3 className="text-sm font-black text-white">
                  ویترین طلایی + صدر جست‌وجو
                </h3>
                <p className="text-slate-300 leading-6">
                  جایگاه اول اسلایدر صفحه اصلی به همراه پین هم‌زمان در صدر نتایج
                  جست‌وجوی شهر.
                </p>
                <p className="font-extrabold text-[#FBBF24] pt-1.5 tabular-nums">
                  ۱,۱۹۰,۰۰۰ تومان (۷ روز) · ۱,۹۹۰,۰۰۰ تومان (۱۴ روز)
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** ۵. صفحه درباره ما (/about) */
export const AboutPage: React.FC = () => {
  const [heroImgError, setHeroImgError] = useState(false);

  return (
    <div dir="rtl" className="bg-white min-h-[70vh]">
      {/* هدر تحریریه مدرن درباره تایم‌تو */}
      <section className="bg-[#F3F6FC] border-b border-[#E6ECF7] pt-10 pb-10 sm:pt-14 sm:pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-4">
          <nav
            aria-label="مسیر صفحه"
            className="flex items-center gap-2 text-xs text-[#64748B]"
          >
            <Link to="/" className="hover:text-[#0057FF] transition-colors">
              صفحه اصلی
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#061138] font-bold">درباره تایم‌تو</span>
          </nav>

          <div className="space-y-2.5 max-w-3xl">
            <p className="text-xs font-extrabold text-[#0057FF]">
              درباره پلتفرم Timeto
            </p>
            <h1 className="text-2xl sm:text-4xl font-black text-[#061138] leading-tight tracking-tight">
              زیرساخت مدرن نوبت‌دهی آنلاین و مدیریت سالن‌های زیبایی در ایران
            </h1>
            <p className="text-sm sm:text-[15px] text-[#475569] leading-7">
              تایم‌تو برای پایان دادن به هماهنگی‌های تلفنی و دایرکتی ساخته شده است؛
              تا مشتریان در چند ثانیه نوبت واقعی رزرو کنند و سالن‌ها با آرامش روی
              کیفیت کار خود تمرکز داشته باشند.
            </p>
          </div>
        </div>
      </section>

      <div className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-12">
          {/* بخش ماموریت و تصویر واقعی مدرن */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            <div className="lg:col-span-7 rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-extrabold text-[#0057FF]">
                  ماموریت تایم‌تو
                </p>
                <h2 className="text-xl sm:text-2xl font-black text-[#061138] leading-snug">
                  ساده‌سازی رزرو نوبت برای مراجعان و نظم‌بخشی به تقویم سالن‌ها
                </h2>
                <p className="text-sm text-[#334155] leading-8">
                  پیدا کردن یک سالن زیبایی، آرایشگاه مردانه، کلینیک پوست و لیزر یا
                  متخصص مستقل مطمئن با تعرفه‌های شفاف و زمان‌های آزاد واقعی نباید
                  نیازمند تماس‌های مکرر باشد. تایم‌تو به مراجعان امکان رزرو آنلاین
                  شبانه‌روزی می‌دهد و به صاحبان سالن‌ها تقویم چندمتخصصه، بیعانه
                  هوشمند، یادآور پیامکی و پرونده مشتریان را یکجا ارائه می‌کند.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#E6ECF7]">
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-black text-[#0057FF] tabular-nums">
                    ۰٪ کارمزد
                  </p>
                  <p className="text-xs text-[#64748B]">
                    روی تمامی نوبت‌ها و بیعانه‌ها
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
                    {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت رایگان
                  </p>
                  <p className="text-xs text-[#64748B]">
                    هدیه شروع در {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز اول
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
                    ۲۴/۷ آنلاین
                  </p>
                  <p className="text-xs text-[#64748B]">
                    رزرو بدون تماس و یادآور پیامکی
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#E2E8F0] bg-[#061138] relative min-h-[260px]">
              {!heroImgError ? (
                <img
                  src="/assets/beauty/salon-women-2.webp"
                  alt="فضای مدرن سالن زیبایی و تجربه رزرو آنلاین تایم‌تو"
                  loading="lazy"
                  decoding="async"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#061138] via-[#0B246A] to-[#0057FF] flex items-center justify-center p-8 text-white">
                  <Sparkles className="w-10 h-10 opacity-80" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061138]/90 via-[#061138]/45 to-transparent p-6 text-white space-y-1">
                <p className="text-xs font-extrabold text-[#60A5FA]">
                  طراحی‌شده برای صنعت زیبایی ایران
                </p>
                <p className="text-sm sm:text-base font-black">
                  ترکیب ویترین حرفه‌ای سالن و تقویم هوشمند شمسی
                </p>
              </div>
            </div>
          </div>

          {/* ۳ مخاطب اصلی تایم‌تو */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-3xl border border-[#E2E8F0] bg-[#FAFCFF] p-6 space-y-3">
              <span className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </span>
              <h3 className="text-base font-black text-[#061138]">
                برای مشتریان و مراجعان
              </h3>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-7">
                مشاهده فهرست کامل خدمات، تعرفه شفاف به تومان، نمونه‌کارها، نظرات
                واقعی و ثبت نوبت آنلاین در چند ثانیه با کد رهگیری و پیامک یادآور.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-[#FAFCFF] p-6 space-y-3">
              <span className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </span>
              <h3 className="text-base font-black text-[#061138]">
                برای سالن‌ها و کلینیک‌ها
              </h3>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-7">
                مدیریت تقویم چندین متخصص به‌صورت هم‌زمان، تنظیم بیعانه برای کاهش
                کنسلی، گزارش درآمد روزانه و پرونده اختصاصی مراجعان در یک پنل یکپارچه.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-[#FAFCFF] p-6 space-y-3">
              <span className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <h3 className="text-base font-black text-[#061138]">
                برای متخصصان مستقل
              </h3>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-7">
                لینک اختصاصی نوبت‌دهی برای بایو اینستاگرام، نمایش تخصص‌ها و
                نمونه‌کارها، دریافت بیعانه امن و پذیرش خودکار مشتری بدون پاسخ‌گویی
                مداوم به دایرکت.
              </p>
            </div>
          </div>

          {/* نماد اعتماد الکترونیکی (اینماد) — حفظ دقیق کد رسمی اینماد */}
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center sm:text-right">
              <p className="text-xs font-extrabold text-[#0057FF]">
                مجوز رسمی و نماد اعتماد الکترونیکی
              </p>
              <h3 className="text-base sm:text-lg font-black text-[#061138]">
                دارای نماد اعتماد الکترونیکی (اینماد) از مرکز توسعه تجارت الکترونیکی
              </h3>
              <p className="text-xs sm:text-sm text-[#475569] leading-7 max-w-xl">
                جهت استعلام اصالت و مشاهده شناسنامه نماد اعتماد الکترونیکی پلتفرم
                تایم‌تو (timeto24.ir)، روی لوگوی اینماد کلیک فرمایید.
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-center min-w-[110px] min-h-[110px]">
              <a
                referrerPolicy="origin"
                target="_blank"
                rel="noopener noreferrer"
                href="https://trustseal.enamad.ir/?id=8562558&Code=FIEVb8zLbqQlmNhZBm2EBXcZrZw4NCcp"
              >
                <img
                  referrerPolicy="origin"
                  src="https://trustseal.enamad.ir/logo.aspx?id=8562558&Code=FIEVb8zLbqQlmNhZBm2EBXcZrZw4NCcp"
                  alt="نماد اعتماد الکترونیکی تایم تو"
                  width={96}
                  height={96}
                  loading="lazy"
                  decoding="async"
                  className="cursor-pointer w-24 h-24 object-contain"
                  {...({
                    code: 'FIEVb8zLbqQlmNhZBm2EBXcZrZw4NCcp',
                  } as Record<string, string>)}
                />
              </a>
            </div>
          </div>

          {/* نوار اقدام نهایی */}
          <div className="rounded-3xl bg-[#061138] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-black">
                آماده شروع تجربه مدرن رزرو آنلاین هستید؟
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-6">
                سالن خود را با {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت
                رایگان راه‌اندازی کنید یا مقالات آموزشی تایم‌تو را بخوانید.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/business/register"
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-[#0057FF] hover:bg-[#1D6BFF] text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap"
              >
                <span>ثبت کسب‌وکار</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>وبلاگ تایم‌تو</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** ۶. صفحه راهنما و پشتیبانی (/help) */
export const HelpPage: React.FC = () => (
  <div dir="rtl" className="bg-white min-h-[70vh]">
    {/* هدر مدرن یکپارچه با برند جدید تایم‌تو */}
    <section className="bg-[#F3F6FC] border-b border-[#E6ECF7] pt-10 pb-9 sm:pt-14 sm:pb-11 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-4">
        <nav
          aria-label="مسیر صفحه"
          className="flex items-center gap-2 text-xs text-[#64748B]"
        >
          <Link to="/" className="hover:text-[#0057FF] transition-colors">
            صفحه اصلی
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#061138] font-bold">پشتیبانی و راهنما</span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-extrabold text-[#0057FF]">
              پاسخگویی مستقیم به مشتریان و صاحبان کسب‌وکار
            </p>
            <h1 className="text-2xl sm:text-4xl font-black text-[#061138] leading-tight tracking-tight">
              مرکز پشتیبانی و راهنمای تایم‌تو
            </h1>
            <p className="text-sm sm:text-[15px] text-[#475569] leading-7">
              برای پیگیری نوبت، راه‌اندازی پنل سالن یا پرسش درباره اشتراک‌ها
              می‌توانید مستقیم تماس بگیرید، تیکت ثبت کنید یا پاسخ سوالات متداول را
              ببینید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] hover:text-[#0057FF] transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>وبلاگ تایم‌تو</span>
            </Link>
            <Link
              to="/guides"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] hover:text-[#0057FF] transition-colors whitespace-nowrap"
            >
              <span>مرکز آموزش‌ها</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>

    <div className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <SupportCenterView hideHeader />
    </div>
  </div>
);
