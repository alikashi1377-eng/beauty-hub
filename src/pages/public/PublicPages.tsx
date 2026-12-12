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
  } = usePrototypeData();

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

  const publicReadyBusinesses = React.useMemo(() => {
    return businesses.filter((b) =>
      isBusinessReadyForPublicDisplay({ business: b, services, specialists })
    );
  }, [businesses, services, specialists]);

  const publicReadyBusinessIds = React.useMemo(() => {
    return new Set(publicReadyBusinesses.flatMap((b) => [b.id, b.slug]));
  }, [publicReadyBusinesses]);

  // استخراج محله‌های واقعی مراکز فعال
  const availableNeighborhoods = React.useMemo(
    () => extractSearchNeighborhoods(publicReadyBusinesses),
    [publicReadyBusinesses]
  );

  // مرتب‌سازی هوشمند نوار لاین‌های خدماتی (اولویت با دسته‌هایی که واقعاً مرکز فعال دارند + لاین‌های سفارشی)
  const smartCategories = React.useMemo(
    () =>
      buildSmartSearchCategories(
        categories,
        publicReadyBusinesses,
        services,
        specialists
      ),
    [categories, publicReadyBusinesses, services, specialists]
  );

  // شمارش زنده مراکز به تفکیک نوع مرکز با لحاظ سایر فیلترها
  const centerTypeCounts = React.useMemo(
    () =>
      computeCenterTypeCounts(publicReadyBusinesses, services, specialists, {
        query,
        categorySlug: categoryFilter,
        neighborhood: neighborhoodFilter,
        minServices,
        verifiedOnly,
        topRatedOnly,
      }),
    [
      publicReadyBusinesses,
      services,
      specialists,
      query,
      categoryFilter,
      neighborhoodFilter,
      minServices,
      verifiedOnly,
      topRatedOnly,
    ]
  );

  // فیلتر و مرتب‌سازی جامع و خدمت‌محور (بدون فیلتر قیمت)
  const finalFiltered = React.useMemo(
    () =>
      filterAndSortSearchBusinesses({
        businesses: publicReadyBusinesses,
        services,
        specialists,
        filters: {
          query,
          categorySlug: categoryFilter,
          type: typeFilter,
          neighborhood: neighborhoodFilter,
          minServices,
          verifiedOnly,
          topRatedOnly,
          sortBy,
        },
      }),
    [
      publicReadyBusinesses,
      services,
      specialists,
      query,
      categoryFilter,
      typeFilter,
      neighborhoodFilter,
      minServices,
      verifiedOnly,
      topRatedOnly,
      sortBy,
    ]
  );

  // پیشنهادهای سریع هوشمند (محبوب‌ترین خدمات/محله‌ها در حالت خالی و تطابق زنده هنگام تایپ)
  const quickSuggestions = React.useMemo(
    () =>
      buildSearchQuickSuggestions({
        query,
        businesses: publicReadyBusinesses,
        services,
        specialists,
        neighborhoods: availableNeighborhoods,
      }),
    [
      query,
      publicReadyBusinesses,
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
    (topRatedOnly ? 1 : 0);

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
    setSortBy('recommended');
    setSearchParams({});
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
        <div className="relative flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2.5 px-3.5 min-h-[44px] rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] focus-within:border-[#0057FF] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0057FF]/10 transition-all">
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
                    onClick={() => setSortBy(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0057FF] text-white'
                        : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#061138]'
                    }`}
                  >
                    {opt.label}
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
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent text-xs font-extrabold text-[#061138] focus:outline-none cursor-pointer"
              >
                <option value="recommended">پیشنهادی</option>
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
            title="مرکزی مطابق با فیلترهای انتخابی شما یافت نشد"
            description="با برداشتن یکی از فیلترها یا انتخاب «همه لاین‌ها» می‌توانید تمام مراکز فعال را ببینید."
            actionLabel="نمایش همه مراکز"
            onAction={handleResetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {finalFiltered.map((biz) => (
              <BusinessCard
                key={biz.id}
                business={biz}
                compact
                isFavorite={favoriteBusinessIds.includes(biz.id)}
                onToggleFavorite={toggleFavoriteBusiness}
              />
            ))}
          </div>
        )}
      </div>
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
  const subscriptionPackages = [
    {
      id: 'plan-independent',
      title: 'پکیج ۱: پایه (متخصص مستقل)',
      priceLabel: '۶۹۰,۰۰۰ تومان',
      periodLabel: '/ ماهانه (۱ ماهه)',
      badge: 'تا ۵۰ نوبت در ماه · کارمزد ۰٪',
      isRecommended: false,
      description:
        'مناسب متخصصان مستقل (ناخن، مژه، فیشیال، میکاپ و پیرایشگر مستقل) با امکان ساخت پکیج‌های ترکیبی خدمات و بدون کسر هیچ کارمزدی از نوبت‌ها.',
      features: [
        '۱۰ نوبت اول کاملاً رایگان هدیه شروع فعالیت (با کارمزد ۰٪)',
        'پذیرش تا ۵۰ نوبت آنلاین در ماه + پیامک تایید و یادآوری دوطرفه',
        'کارمزد ۰٪ از نوبت‌ها — واریز ۱۰۰٪ بیعانه به کیف پول و تسویه هفتگی شبا',
        'امکان ساخت پکیج‌های ترکیبی و تخفیف‌دار خدمات ✓',
        'ثبت ۱ متخصص فعال + تقویم نوبت‌دهی، لینک اختصاصی بایو و QR کد',
        'حسابداری دخل روزانه (آنلاین و حضوری) و پرونده مشتریان',
      ],
    },
    {
      id: 'plan-professional',
      title: 'پکیج ۲: حرفه‌ای ⭐ (پرفروش)',
      priceLabel: '۱,۰۹۰,۰۰۰ تومان',
      periodLabel: '/ ماهانه (۱ ماهه)',
      badge: 'تا ۱۳۰ نوبت · استوری + ۱۵٪ تخفیف بنر',
      isRecommended: true,
      description:
        'بهترین انتخاب برای متخصصان پرمشتری و سالن‌های رو به رشد؛ شامل استوری بالای پروفایل، تیک آبی و ۱۵٪ تخفیف دائمی خرید جایگاه بنر و صدر جست‌وجو.',
      features: [
        '۱۰ نوبت اول کاملاً رایگان طی ۷ روز از تکمیل پروفایل (با کارمزد ۰٪)',
        'پذیرش تا ۱۳۰ نوبت آنلاین در ماه + پیامک تایید و یادآوری خودکار',
        'کارمزد ۰٪ از تمامی نوبت‌ها (واریز ۱۰۰٪ بیعانه به کیف پول)',
        'امکان ساخت پکیج‌های ترکیبی خدمات + ثبت تا ۳ متخصص با تقویم مجزا',
        'فعال شدن قابلیت انتشار «استوری نمونه کار و تخفیف» بالای پروفایل ✓',
        '۱۵٪ تخفیف دائمی خرید جایگاه بنر صفحه اول و صدر نتایج جست‌وجو',
        'تیک آبی «مجموعه تاییدشده ✓» + ۱۰۰ پیامک تبلیغاتی هدیه ماهانه',
      ],
    },
    {
      id: 'plan-vip-brand',
      title: 'پکیج ۳: سالن و کلینیک VIP 👑',
      priceLabel: '۱,۶۹۰,۰۰۰ تومان',
      periodLabel: '/ ماهانه (۱ ماهه)',
      badge: 'نوبت نامحدود · ۳۰٪ تخفیف بنر',
      isRecommended: false,
      description:
        'ویژه سالن‌های بزرگ، کلینیک‌های زیبایی و مراکز لیزر پرمراجعه با تقویم چندمتخصصه، استوری طلایی و ۳۰٪ تخفیف خرید بنر و صدرنشینی.',
      features: [
        'پذیرش نوبت آنلاین نامحدود (تا ۴۰۰ نوبت در ماه) با کارمزد ۰٪',
        'ساخت پکیج‌های ترکیبی خدمات VIP + ثبت تا ۱۰ متخصص هم‌زمان با تقویم مجزا',
        'انتشار استوری نامحدود با کادر طلایی VIP + نشان طلایی منتخب شهر ★',
        '۳۰٪ تخفیف دائمی خرید بنر صفحه اول و صدر نتایج جست‌وجو (۷ و ۱۴ روزه)',
        'اولویت نمایش بالاتر در لیست جست‌وجوی شهر + ۳۰۰ پیامک تبلیغاتی هدیه',
        'گزارش تفکیکی عملکرد و سهم درآمد هر متخصص + تسویه هفتگی شبا',
      ],
    },
  ];

  return (
    <div className="space-y-10">
      <PageHeader
        kicker="ویژه متخصصان مستقل، مدیران سالن و مراکز لیزر · کارمزد ۰٪ از نوبت‌ها"
        title="شروع با ۱۰ نوبت هدیه در ۷ روز اول — سپس اشتراک شفاف ماهانه بدون کسر کارمزد"
        subtitle="در تایم تو هیچ کارمزد درصدی از خدمات و بیعانه شما کسر نمی‌شود (کارمزد ۰٪)! پس از تکمیل پروفایل، تا ۷ روز یا ۱۰ نوبت اول کاملاً رایگان شروع کنید و سپس با یکی از ۳ پکیج ماهانه، ۱۰۰٪ درآمد نوبت‌های خود را حفظ نمایید."
        breadcrumbs={[
          { label: 'صفحه اصلی', href: '/' },
          { label: 'تعرفه و شرایط همکاری' },
        ]}
      />

      {/* بخش ارزش همکاری بدون ریسک برای متخصص و سالن‌دار */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-[#CBD5E1] shadow-2xs space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-extrabold">
            <CalendarCheck className="w-4 h-4" />
            <span>۱۰ نوبت رایگان در ۷ روز اول</span>
          </div>
          <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
            ابتدا در عمل تست کنید، سپس اشتراک تهیه نمایید
          </h2>
          <p className="text-xs text-[#334155] leading-relaxed">
            هر کسب‌وکار پس از تکمیل پروفایل و شروع پذیرش، تا ۷ روز یا تکمیل ۱۰ نوبت اول هدیه با پیامک دوطرفه و کارمزد ۰٪ دریافت می‌کند تا بدون هیچ هزینه‌ای روند کار را تجربه کند.
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-[#CBD5E1] shadow-2xs space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E0ECFF] text-[#0057FF] text-xs font-extrabold">
            <TrendingUp className="w-4 h-4" />
            <span>کارمزد ۰٪ از بیعانه و خدمات</span>
          </div>
          <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
            حتی روی خدمات میلیونی، هیچ درصدی کسر نمی‌شود
          </h2>
          <p className="text-xs text-[#334155] leading-relaxed">
            برخلاف پلتفرم‌های کمیسیونی، ۱۰۰٪ بیعانه پایه مشتری بدون کسر حتی یک ریال کمیسیون به کیف پول شما واریز می‌شود و مشتری ۲٪ هزینه درگاه بانکی را می‌پردازد.
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-[#CBD5E1] shadow-2xs space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#D97706] text-xs font-extrabold">
            <ShieldCheck className="w-4 h-4" />
            <span>تسویه منظم هفتگی شبا (پایا)</span>
          </div>
          <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
            واریز ۱۰۰٪ بیعانه‌ها در سیکل هفتگی شنبه‌ها
          </h2>
          <p className="text-xs text-[#334155] leading-relaxed">
            پس از انجام نوبت مشتری، کل بیعانه‌های جمع‌شده در کیف پول شما در سیکل هفتگی پایا (شنبه‌ها) مستقیماً به شماره شبای ثبت‌شده شما واریز می‌گردد.
          </p>
        </div>
      </div>

      {/* کارت‌های ۳ پکیج اشتراک ماهانه (فقط ۱ ماهه) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {subscriptionPackages.map((pkg) => (
          <Card
            key={pkg.id}
            className={`rounded-3xl flex flex-col justify-between space-y-6 ${
              pkg.isRecommended
                ? 'border-[#0057FF] ring-2 ring-[#0057FF]/15'
                : ''
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#061138]">
                  {pkg.title}
                </h2>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-black shrink-0 ${
                    pkg.isRecommended
                      ? 'bg-[#0057FF] text-white'
                      : 'bg-[#E0ECFF] text-[#0057FF]'
                  }`}
                >
                  {pkg.badge}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {pkg.description}
              </p>

              <div className="pt-2 pb-4 border-b border-[#E2E8F0]">
                <span className="text-2xl sm:text-3xl font-extrabold text-[#061138] tabular-nums">
                  {pkg.priceLabel}
                </span>
                <span className="text-xs font-bold text-[#64748B] mr-1.5">
                  {pkg.periodLabel}
                </span>
                <span className="block text-xs font-extrabold text-[#059669] mt-1">
                  ✓ همراه با ۱۰ نوبت هدیه (تا ۷ روز) + کارمزد ۰٪
                </span>
              </div>

              <ul className="space-y-2.5 pt-2">
                {pkg.features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-[#061138]"
                  >
                    <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link to="/business/register">
              <Button
                variant={pkg.isRecommended ? 'primary' : 'outline'}
                fullWidth
              >
                شروع رایگان ۷ روزه و انتخاب پکیج
              </Button>
            </Link>
          </Card>
        ))}
      </div>

      {/* بخش جایگاه‌های تبلیغاتی ۷ روزه و ۱۴ روزه (حداکثر ۲ هفته) */}
      <div className="rounded-3xl bg-[#061138] text-white p-6 sm:p-8 space-y-5 border border-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#00E5FF]">
              <Sparkles className="w-4 h-4" />
              <span>
                جایگاه‌های تبلیغاتی ۷ روزه و ۱۴ روزه (حداکثر ۲ هفته جهت گردش منصفانه ویترین)
              </span>
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              بنر صفحه اول و صدر نتایج جست‌وجو با ۱۵٪ تا ۳۰٪ تخفیف ویژه مشترکین حرفه‌ای و VIP
            </h2>
          </div>
          <Link to="/app/marketing">
            <Button variant="accent" size="sm">
              <span>ورود به پنل تبلیغات سالن ←</span>
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#00E5FF]/20 text-[#00E5FF] font-extrabold">
              ★ صدرنشینی در جست‌وجو (حداکثر ۲ هفته)
            </span>
            <h3 className="text-sm font-extrabold text-white">
              پین در ردیف اول نتایج جست‌وجو (/search)
            </h3>
            <p className="text-slate-200 leading-relaxed">
              نمایش تضمینی سالن شما در بالای فهرست جست‌وجوی خدمات و محله‌ها به مدت ۷ یا ۱۴ روز (حداکثر ۲ هفته).
            </p>
            <p className="font-extrabold text-[#00E5FF] pt-1 tabular-nums">
              ۵۹۰,۰۰۰ تومان (۷ روزه) | ۹۹۰,۰۰۰ تومان (۱۴ روزه)
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#00E5FF]/20 text-[#00E5FF] font-extrabold">
              ویترین صفحه اول (حداکثر ۲ هفته)
            </span>
            <h3 className="text-sm font-extrabold text-white">
              بنر اختصاصی در صفحه اول تایم تو
            </h3>
            <p className="text-slate-200 leading-relaxed">
              قرارگیری بنر تصویری بزرگ سالن شما در بخش «پیشنهادهای ویژه رزرو آنلاین» صفحه اصلی به مدت ۱ یا ۲ هفته.
            </p>
            <p className="font-extrabold text-[#00E5FF] pt-1 tabular-nums">
              ۸۹۰,۰۰۰ تومان (۷ روزه) | ۱,۴۹۰,۰۰۰ تومان (۱۴ روزه)
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-extrabold">
              پکیج ترکیبی VIP (حداکثر ۲ هفته)
            </span>
            <h3 className="text-sm font-extrabold text-white">
              ویترین طلایی اول صفحه اصلی + صدر جست‌وجو
            </h3>
            <p className="text-slate-200 leading-relaxed">
              جایگاه اول اسلایدر صفحه اصلی به همراه پین هم‌زمان در صدر نتایج جست‌وجوی شهر (با ۱۵٪ و ۳۰٪ تخفیف پکیج‌های ۲ و ۳).
            </p>
            <p className="font-extrabold text-amber-300 pt-1 tabular-nums">
              ۱,۱۹۰,۰۰۰ تومان (۷ روزه) | ۱,۹۹۰,۰۰۰ تومان (۱۴ روزه)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/** ۵. صفحه درباره ما (/about) */
export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-10">
      <PageHeader
        kicker="معرفی پلتفرم"
        title="درباره Timeto (تایم تو)"
        subtitle="پلتفرم تخصصی رزرو آنلاین خدمات زیبایی و مدیریت یکپارچه سالن‌ها، آرایشگاه‌ها و متخصصان در ایران"
        breadcrumbs={[{ label: 'صفحه اصلی', href: '/' }, { label: 'درباره ما' }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Card className="lg:col-span-7 rounded-3xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <p className="text-xs font-bold text-[#0057FF]">
              ماموریت Timeto (تایم تو)
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#061138]">
              ساده‌سازی رزرو نوبت برای مراجعان و نظم‌بخشی به تقویم سالن‌ها
            </h2>
            <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
              پیدا کردن یک سالن زیبایی، آرایشگاه مردانه یا متخصص پوست مطمئن با
              تعرفه‌های شفاف و زمان‌های آزاد واقعی، نباید نیازمند تماس‌های مکرر
              تلفنی باشد. Timeto به مراجعان کمک می‌کند در هر ساعت از شبانه‌روز
              نوبت خود را رزرو کنند و به صاحبان سالن‌ها ابزارهای حرفه‌ای برای
              مدیریت تقویم، بیعانه و پرونده مشتریان می‌دهد.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E6E0F5] text-xs">
            <div>
              <p className="text-base font-extrabold text-[#8B5CF6]">تقویم شمسی</p>
              <p className="text-[#6B6480]">محاسبه دقیق ساعات کاری</p>
            </div>
            <div>
              <p className="text-base font-extrabold text-[#8B5CF6]">تعرفه شفاف</p>
              <p className="text-[#6B6480]">نمایش قیمت و زمان هر خدمت</p>
            </div>
            <div>
              <p className="text-base font-extrabold text-[#8B5CF6]">یادآور پیامکی</p>
              <p className="text-[#6B6480]">کاهش عدم حضور در نوبت‌ها</p>
            </div>
          </div>
        </Card>

        <div className="lg:col-span-5">
          <VisualMediaIllustration
            theme="rose"
            composition="mirror"
            categoryLabel="تجربه مدرن رزرو"
            title="طراحی‌شده برای صنعت زیبایی ایران"
            subtitle="ترکیب ویترین آنلاین سالن و تقویم هوشمند"
            city="سراسر ایران"
            className="h-full min-h-[240px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-3xl space-y-2.5">
          <h3 className="text-base font-extrabold text-[#1E1B2E]">
            برای مشتریان و مراجعان
          </h3>
          <p className="text-xs text-[#6B6480] leading-relaxed">
            مشاهده فهرست کامل خدمات، تعرفه به تومان، نمونه‌کارها و ثبت نوبت
            آنلاین با دریافت کد رهگیری.
          </p>
        </Card>

        <Card className="rounded-3xl space-y-2.5">
          <h3 className="text-base font-extrabold text-[#1E1B2E]">
            برای سالن‌های زیبایی
          </h3>
          <p className="text-xs text-[#6B6480] leading-relaxed">
            مدیریت تقویم چندین متخصص، تعریف ساعات کاری و استثنائات، و ثبت
            پرونده مراجعان در یک محیط ساده.
          </p>
        </Card>

        <Card className="rounded-3xl space-y-2.5">
          <h3 className="text-base font-extrabold text-[#1E1B2E]">
            برای متخصصان مستقل
          </h3>
          <p className="text-xs text-[#6B6480] leading-relaxed">
            صفحه پروفایل اختصاصی برای معرفی تخصص‌ها، نمایش نمونه‌کارها و پذیرش
            مستقیم نوبت از مراجعان.
          </p>
        </Card>
      </div>

      {/* نماد اعتماد الکترونیکی (اینماد) — فقط در صفحه درباره ما */}
      <Card className="rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6 border border-[#E2E8F0] bg-white">
        <div className="space-y-1.5 text-center sm:text-right">
          <p className="text-xs font-extrabold text-[#0057FF]">
            مجوز رسمی و نماد اعتماد الکترونیکی
          </p>
          <h3 className="text-base font-extrabold text-[#061138]">
            دارای نماد اعتماد الکترونیکی (اینماد) از مرکز توسعه تجارت الکترونیکی
          </h3>
          <p className="text-xs text-[#64748B] leading-relaxed max-w-xl">
            جهت استعلام اصالت و مشاهده شناسنامه نماد اعتماد الکترونیکی پلتفرم تایم تو (timeto24.ir)، روی لوگوی اینماد کلیک فرمایید.
          </p>
        </div>

        <div
          className="shrink-0 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-center min-w-[110px] min-h-[110px]"
          dangerouslySetInnerHTML={{
            __html: `<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=8562558&Code=FIEVb8zLbqQlmNhZBm2EBXcZrZw4NCcp'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=8562558&Code=FIEVb8zLbqQlmNhZBm2EBXcZrZw4NCcp' alt='' style='cursor:pointer' code='FIEVb8zLbqQlmNhZBm2EBXcZrZw4NCcp'></a>`,
          }}
        />
      </Card>
    </div>
  );
};

/** ۶. صفحه راهنما و پشتیبانی (/help) */
export const HelpPage: React.FC = () => <SupportCenterView />;
