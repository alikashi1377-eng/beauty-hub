import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Edit3,
  Home,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { TIMETO_3D_CATEGORY_ICONS } from '../../data/timetoAvatars';
import {
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  ServiceItem,
  SpecialistItem,
} from '../../types';
import {
  ONBOARDING_SERVICE_CATEGORIES,
  type OnboardingServiceCategoryGroup,
} from '../../utils/businessOnboardingCatalog';
import {
  areServiceLineSlugsEquivalent,
  areServiceLinesCompatibleForAffiliation,
  computeNextSpecialtiesForLineToggle,
  doesInternalSpecialistOfferService,
  isHostCenterBusiness,
  resolveInternalSpecialistMatchedLineSlugs,
} from '../../utils/clinicAffiliationLogic';
import {
  formatDurationMinutes,
  formatNumericInputWithCommas,
  formatPriceToman,
  formatServicePriceShort,
  parseNumericInput,
  toPersianDigits,
} from '../../utils/formatters';
import { buildSafeServiceCategorySlug } from '../../utils/serviceIntegrity';
import { getMeaningfulServiceDescription } from '../../utils/servicePresentation';
import {
  doesServiceBelongToGuidedGroup,
  resolveGuidedWizardReadiness,
} from '../../utils/panelBusinessLogic';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';

interface BusinessServicesGuidedFlowProps {
  currentBiz: BusinessItem | null | undefined;
  bizServices: ServiceItem[];
  allServices?: ServiceItem[];
  allBusinesses?: BusinessItem[];
  affiliations?: BusinessSpecialistAffiliation[];
  specialists: SpecialistItem[];
  onAddService: (item: Omit<ServiceItem, 'id'>) => boolean;
  onUpdateService: (id: string, patch: Partial<ServiceItem>) => void;
  onDeleteService: (id: string) => void;
  onAddSpecialist?: (item: Omit<SpecialistItem, 'id'>) => void;
  onUpdateSpecialist: (id: string, patch: Partial<SpecialistItem>) => void;
  onUpdateAffiliationSettings?: (input: {
    affiliationId: string;
    actorBusinessId: string;
    patch: Partial<
      Pick<
        BusinessSpecialistAffiliation,
        | 'settlementMode'
        | 'commissionPercent'
        | 'allowedCategorySlugs'
        | 'showAffiliationPublicly'
      >
    >;
  }) => Promise<boolean> | void;
  onUpdateBusinessProfile: (
    businessId: string,
    patch: Partial<BusinessItem>,
    options?: { silentToast?: boolean }
  ) => void;
  onOpenAdvancedList?: () => void;
  onOpenCustomServiceModal?: (categoryTitle?: string) => void;
  onOpenProEditService: (srv: ServiceItem) => void;
  onOpenProAddService?: (
    categoryTitle: string,
    categorySlug: string,
    mode: 'SINGLE' | 'PACKAGE'
  ) => void;
  onOverviewModeChange?: (isOverview: boolean) => void;
  onShowToast: (
    msg: string,
    variant?: 'success' | 'warning' | 'info'
  ) => void;
}

type GuidedViewMode = 'OVERVIEW' | 'TOGGLES' | 'WIZARD';
type WizardStep = 1 | 2 | 3 | 4;

function resolveCategory3DIcon(categoryId: string): string {
  switch (categoryId) {
    case 'nails':
      return TIMETO_3D_CATEGORY_ICONS.nailsGlam;
    case 'makeup':
      return TIMETO_3D_CATEGORY_ICONS.makeupBeauty;
    case 'haircut':
    case 'hair-style':
    case 'hair-color':
    case 'hair-care':
    case 'hair-extension':
      return TIMETO_3D_CATEGORY_ICONS.hairBeauty;
    case 'face-wax':
    case 'brows':
    case 'eyelash':
      return TIMETO_3D_CATEGORY_ICONS.browsLashes;
    case 'skin-facial':
    case 'laser-hair-removal':
      return TIMETO_3D_CATEGORY_ICONS.laserSkincare;
    case 'permanent-makeup':
      return TIMETO_3D_CATEGORY_ICONS.aestheticClinic;
    case 'men-barber':
      return TIMETO_3D_CATEGORY_ICONS.barberGrooming;
    case 'massage-spa':
      return TIMETO_3D_CATEGORY_ICONS.massageSpa;
    default:
      return TIMETO_3D_CATEGORY_ICONS.hairBeauty;
  }
}

function parseCustomCategoryTitle(rawSlugOrId: string): string {
  const trimmed = String(rawSlugOrId || '').trim();
  if (trimmed.startsWith('custom:')) {
    return trimmed.slice('custom:'.length).trim();
  }
  if (trimmed.startsWith('custom-')) {
    return trimmed.slice('custom-'.length).trim();
  }
  return trimmed;
}

function doesServiceBelongToGroup(
  srv: ServiceItem,
  group: OnboardingServiceCategoryGroup,
  allGroups?: ReadonlyArray<OnboardingServiceCategoryGroup>
): boolean {
  return doesServiceBelongToGuidedGroup(srv, group, allGroups);
}

function isServicePriceConfigured(srv: ServiceItem): boolean {
  return Number(srv.priceToman) > 0;
}

function isServiceSelectedInGuidedFlow(srv: ServiceItem): boolean {
  return srv.isActive !== false || !isServicePriceConfigured(srv);
}

export const BusinessServicesGuidedFlow: React.FC<
  BusinessServicesGuidedFlowProps
> = ({
  currentBiz,
  bizServices,
  allServices = [],
  allBusinesses = [],
  affiliations = [],
  specialists,
  onAddService,
  onUpdateService,
  onDeleteService,
  onAddSpecialist,
  onUpdateSpecialist,
  onUpdateAffiliationSettings,
  onUpdateBusinessProfile,
  onOpenProEditService,
  onOpenProAddService,
  onOverviewModeChange,
  onShowToast,
}) => {
  const [viewMode, setViewMode] = useState<GuidedViewMode>('OVERVIEW');
  useEffect(() => {
    onOverviewModeChange?.(viewMode === 'OVERVIEW');
  }, [viewMode, onOverviewModeChange]);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('haircut');
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);

  // دسته‌های دلخواه ساخته‌شده در نشست فعلی (برای حفظ نمایش در لیست غیرفعال حتی پس از خاموش کردن)
  const [sessionCustomCategories, setSessionCustomCategories] = useState<
    OnboardingServiceCategoryGroup[]
  >([]);

  // مودال «دستهٔ جدید»
  const [newCategoryModalOpen, setNewCategoryModalOpen] = useState(false);
  const [newCategoryTitleInput, setNewCategoryTitleInput] = useState('');

  // فرم افزودن خدمت دلخواه درون گام ۱
  const [customSubserviceInput, setCustomSubserviceInput] = useState('');

  // وضعیت آکاردئون گام ۲ (قیمت و زمان حرفه‌ای)
  const [expandedStep2ServiceId, setExpandedStep2ServiceId] = useState<
    string | null
  >(null);

  // وضعیت بازشدن انتخاب جزئی خدمات برای هر متخصص در گام ۳
  const [expandedStaffServicesId, setExpandedStaffServicesId] = useState<
    string | null
  >(null);

  // مودال افزودن سریع پرسنل داخلی درون گام ۳
  const [quickStaffModalOpen, setQuickStaffModalOpen] = useState(false);
  const [quickStaffName, setQuickStaffName] = useState('');
  const [quickStaffRole, setQuickStaffRole] = useState('');

  const [confirmDeleteService, setConfirmDeleteService] =
    useState<ServiceItem | null>(null);

  // ساخت فهرست کامل دسته‌ها: استاندارد تایم‌تو + دسته‌های سفارشی موجود در categorySlugs، خدمات یا ساخته‌شده در نشست
  const allCategories = useMemo<OnboardingServiceCategoryGroup[]>(() => {
    const base: OnboardingServiceCategoryGroup[] = [
      ...ONBOARDING_SERVICE_CATEGORIES,
    ];

    const ensureCustomGroup = (rawTitle: string, preferredSlug?: string) => {
      const cleanTitle = parseCustomCategoryTitle(rawTitle);
      if (!cleanTitle) return;
      const alreadyExists = base.some(
        (g) =>
          g.title.trim() === cleanTitle ||
          g.id === rawTitle ||
          g.id === `custom-${cleanTitle}` ||
          g.id === `custom:${cleanTitle}`
      );
      if (alreadyExists) return;
      base.push({
        id: `custom-${cleanTitle}`,
        title: cleanTitle,
        categorySlug:
          preferredSlug || buildSafeServiceCategorySlug(cleanTitle),
        items: [],
      });
    };

    sessionCustomCategories.forEach((customGroup) => {
      ensureCustomGroup(customGroup.title, customGroup.categorySlug);
    });

    (currentBiz?.categorySlugs || []).forEach((slug) => {
      const matchesBase = base.some(
        (g) => g.id === slug || g.title === slug || g.categorySlug === slug
      );
      if (!matchesBase) {
        ensureCustomGroup(
          slug,
          slug.startsWith('custom:')
            ? slug
            : buildSafeServiceCategorySlug(parseCustomCategoryTitle(slug))
        );
      }
    });

    bizServices.forEach((srv) => {
      const matched = base.some((g) => doesServiceBelongToGroup(srv, g, base));
      if (!matched) {
        const catTitle = srv.category.trim() || 'سایر خدمات';
        ensureCustomGroup(catTitle, srv.categorySlug);
      }
    });

    return base;
  }, [bizServices, currentBiz?.categorySlugs, sessionCustomCategories]);

  // استخراج شناسه دسته‌های فعال کسب‌وکار (بدون برگرداندن خودکار دسته‌های خاموش‌شده)
  const activeCategoryIdSet = useMemo(() => {
    const set = new Set<string>();
    const savedSlugs = currentBiz?.categorySlugs || [];
    savedSlugs.forEach((slug) => {
      const cleanCustomTitle = parseCustomCategoryTitle(slug);
      const direct = allCategories.find(
        (c) =>
          c.id === slug ||
          c.title === slug ||
          (cleanCustomTitle && c.title === cleanCustomTitle)
      );
      if (direct) {
        set.add(direct.id);
      } else {
        allCategories
          .filter((c) => c.categorySlug === slug)
          .forEach((c) => set.add(c.id));
      }
    });

    // فقط دسته‌هایی که واقعاً خدمت انتخاب‌شده/فعال دارند نیز فعال بمانند
    allCategories.forEach((cat) => {
      if (
        bizServices.some(
          (srv) =>
            isServiceSelectedInGuidedFlow(srv) &&
            doesServiceBelongToGroup(srv, cat, allCategories)
        )
      ) {
        set.add(cat.id);
      }
    });

    // پیش‌فرض تمیز برای سالن جدیدی که هنوز دسته‌ای نگزیده
    if (set.size === 0) {
      if (currentBiz?.type === BusinessType.MenBarbershop) {
        set.add('men-barber');
      } else if (currentBiz?.type === BusinessType.BeautyClinic) {
        set.add('skin-facial');
        set.add('laser-hair-removal');
      } else if (currentBiz?.categorySlug) {
        const byPrimarySlug = allCategories.filter(
          (c) =>
            c.id === currentBiz.categorySlug ||
            c.categorySlug === currentBiz.categorySlug
        );
        if (byPrimarySlug.length > 0) {
          byPrimarySlug.slice(0, 3).forEach((c) => set.add(c.id));
        } else {
          set.add('haircut');
          set.add('hair-color');
          set.add('nails');
        }
      } else {
        set.add('haircut');
        set.add('nails');
        set.add('skin-facial');
      }
    }

    return set;
  }, [
    allCategories,
    bizServices,
    currentBiz?.categorySlug,
    currentBiz?.categorySlugs,
    currentBiz?.type,
  ]);

  const activeCategories = useMemo(
    () => allCategories.filter((c) => activeCategoryIdSet.has(c.id)),
    [allCategories, activeCategoryIdSet]
  );

  const inactiveCategories = useMemo(
    () => allCategories.filter((c) => !activeCategoryIdSet.has(c.id)),
    [allCategories, activeCategoryIdSet]
  );

  const selectedCategoryGroup = useMemo(
    () =>
      allCategories.find((c) => c.id === activeCategoryId) ||
      activeCategories[0] ||
      allCategories[0],
    [allCategories, activeCategoryId, activeCategories]
  );

  const servicesForSelectedCategory = useMemo(
    () =>
      selectedCategoryGroup
        ? bizServices.filter((s) =>
            doesServiceBelongToGroup(s, selectedCategoryGroup)
          )
        : [],
    [bizServices, selectedCategoryGroup]
  );

  const selectedServicesInCategory = useMemo(
    () => servicesForSelectedCategory.filter(isServiceSelectedInGuidedFlow),
    [servicesForSelectedCategory]
  );

  const bizSpecialists = useMemo(
    () =>
      currentBiz
        ? specialists.filter(
            (sp) =>
              (sp.businessId === currentBiz.id ||
                sp.businessId === currentBiz.slug) &&
              sp.isActive !== false
          )
        : [],
    [currentBiz, specialists]
  );

  const ownerSpecialist = useMemo(() => {
    if (!currentBiz || bizSpecialists.length === 0) return null;
    const ownerNameNorm = (currentBiz.ownerName || '').trim();
    return (
      bizSpecialists.find(
        (sp) =>
          sp.fullName.trim() === ownerNameNorm ||
          sp.roleTitle?.includes('مدیر') ||
          sp.id.includes('owner')
      ) || bizSpecialists[0]
    );
  }, [currentBiz, bizSpecialists]);

  const handleToggleCategoryEnabled = (catId: string) => {
    if (!currentBiz) return;
    const nextIds = new Set(activeCategoryIdSet);
    const targetGroup = allCategories.find((c) => c.id === catId);
    const isCurrentlyActive = nextIds.has(catId);

    if (isCurrentlyActive) {
      if (nextIds.size <= 1) {
        onShowToast('حداقل یک دسته‌بندی خدمات باید فعال بماند.', 'warning');
        return;
      }
      nextIds.delete(catId);

      // هنگام غیرفعال‌سازی یک دسته، آیتم‌های داخل آن نباید خودکار فعال بمانند
      if (targetGroup) {
        bizServices
          .filter((srv) => doesServiceBelongToGroup(srv, targetGroup, allCategories))
          .forEach((srv) => {
            if (!isServicePriceConfigured(srv)) {
              onDeleteService(srv.id);
            } else if (srv.isActive !== false) {
              onUpdateService(srv.id, { isActive: false });
            }
          });
      }
    } else {
      // هنگام فعال‌سازی دسته، فقط خود دسته فعال می‌شود و هیچ آیتمی پیش‌فرض انتخاب/فعال نمی‌شود
      nextIds.add(catId);
    }

    onUpdateBusinessProfile(
      currentBiz.id,
      {
        categorySlugs: Array.from(nextIds),
      },
      { silentToast: true }
    );
    if (targetGroup) {
      onShowToast(
        isCurrentlyActive
          ? `دسته‌بندی «${targetGroup.title}» غیرفعال شد.`
          : `دسته‌بندی «${targetGroup.title}» فعال شد ✓`,
        isCurrentlyActive ? 'info' : 'success'
      );
    }
  };

  const handleCreateCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz) return;
    const cleanTitle = newCategoryTitleInput.replace(/\s+/g, ' ').trim();
    if (cleanTitle.length < 2) {
      onShowToast('لطفاً نام دسته‌بندی را وارد کنید.', 'warning');
      return;
    }

    const existing = allCategories.find(
      (c) => c.title.trim() === cleanTitle
    );

    const nextIds = new Set(activeCategoryIdSet);
    if (existing) {
      nextIds.add(existing.id);
    } else {
      const customId = `custom-${cleanTitle}`;
      const customGroup: OnboardingServiceCategoryGroup = {
        id: customId,
        title: cleanTitle,
        categorySlug: buildSafeServiceCategorySlug(cleanTitle),
        items: [],
      };
      setSessionCustomCategories((prev) =>
        prev.some((g) => g.id === customId) ? prev : [...prev, customGroup]
      );
      nextIds.add(customId);
    }

    onUpdateBusinessProfile(
      currentBiz.id,
      {
        categorySlugs: Array.from(nextIds),
      },
      { silentToast: true }
    );

    setNewCategoryTitleInput('');
    setNewCategoryModalOpen(false);
    onShowToast(`دسته «${cleanTitle}» اضافه و فعال شد ✓`);
  };

  const openCategoryWizard = (catId: string, step: WizardStep = 1) => {
    setActiveCategoryId(catId);
    setWizardStep(step);
    setCustomSubserviceInput('');
    setExpandedStep2ServiceId(null);
    setViewMode('WIZARD');
  };

  const handleToggleTemplateSubservice = (
    title: string,
    defaultDuration: number
  ) => {
    if (!currentBiz || !selectedCategoryGroup) return;
    const existing = servicesForSelectedCategory.find(
      (s) => s.title.trim() === title.trim()
    );
    if (existing) {
      if (!isServicePriceConfigured(existing)) {
        onDeleteService(existing.id);
      } else {
        onUpdateService(existing.id, {
          isActive: existing.isActive === false ? true : false,
        });
      }
      return;
    }

    onAddService({
      businessId: currentBiz.id,
      category: selectedCategoryGroup.title,
      categorySlug:
        selectedCategoryGroup.id.startsWith('custom-')
          ? selectedCategoryGroup.categorySlug
          : selectedCategoryGroup.id,
      title: title.trim(),
      durationMinutes: defaultDuration || 30,
      pricingType: 'FIXED',
      priceToman: 0,
      requiresConsultation: false,
      onlineBookingEnabled: true,
      isActive: false,
      description: '',
    });
  };

  const handleAddCustomSubservice = () => {
    const clean = customSubserviceInput.trim();
    if (!clean || !currentBiz || !selectedCategoryGroup) return;
    const existing = servicesForSelectedCategory.find(
      (s) => s.title.trim() === clean
    );
    if (existing) {
      if (!isServiceSelectedInGuidedFlow(existing)) {
        onUpdateService(existing.id, { isActive: true });
        setCustomSubserviceInput('');
        onShowToast(`خدمت «${clean}» به فهرست اضافه شد ✓`);
        return;
      }
      onShowToast('این خدمت قبلاً در این دسته اضافه شده است.', 'warning');
      return;
    }
    const ok = onAddService({
      businessId: currentBiz.id,
      category: selectedCategoryGroup.title,
      categorySlug:
        selectedCategoryGroup.id.startsWith('custom-')
          ? selectedCategoryGroup.categorySlug
          : selectedCategoryGroup.id,
      title: clean,
      durationMinutes: 30,
      pricingType: 'FIXED',
      priceToman: 0,
      requiresConsultation: false,
      onlineBookingEnabled: true,
      isActive: false,
      description: '',
    });
    if (ok) {
      setCustomSubserviceInput('');
      onShowToast(`خدمت «${clean}» به فهرست اضافه شد ✓`);
    }
  };

  const activeHostAffiliations = useMemo(() => {
    if (!currentBiz || !isHostCenterBusiness(currentBiz)) return [];
    return affiliations.filter(
      (a) => a.hostBusinessId === currentBiz.id && a.status === 'ACTIVE'
    );
  }, [affiliations, currentBiz]);

  const activeCategorySlug =
    selectedCategoryGroup?.categorySlug || selectedCategoryGroup?.id || '';

  const isSpecialistAssignedToCategory = (sp: SpecialistItem): boolean => {
    if (!selectedCategoryGroup) return false;
    const catTitle = selectedCategoryGroup.title.trim();
    const catSlug = activeCategorySlug;
    const catId = selectedCategoryGroup.id;

    const hasExplicitToken = (sp.specialties || []).some(
      (t) =>
        t.trim() === catTitle ||
        (catSlug && areServiceLineSlugsEquivalent(t, catSlug)) ||
        areServiceLineSlugsEquivalent(t, catId)
    );
    const matchedSlugs = resolveInternalSpecialistMatchedLineSlugs(sp);
    const hasMatchedSlug = matchedSlugs.some(
      (ms) =>
        (catSlug && areServiceLineSlugsEquivalent(ms, catSlug)) ||
        areServiceLineSlugsEquivalent(ms, catId)
    );
    const assignedViaService = selectedServicesInCategory.some((srv) =>
      srv.assignedSpecialistIds?.includes(sp.id)
    );
    return hasExplicitToken || hasMatchedSlug || assignedViaService;
  };

  const isAffiliationAssignedToCategory = (
    aff: BusinessSpecialistAffiliation
  ): boolean => {
    if (!selectedCategoryGroup) return false;
    const catSlug = activeCategorySlug;
    const catId = selectedCategoryGroup.id;
    return (aff.allowedCategorySlugs || []).some(
      (slug) =>
        slug === catId ||
        (catSlug && areServiceLineSlugsEquivalent(slug, catSlug)) ||
        areServiceLineSlugsEquivalent(slug, catId)
    );
  };

  const getAffiliationOwnCategoryServices = (
    aff: BusinessSpecialistAffiliation
  ): ServiceItem[] => {
    if (!selectedCategoryGroup || !aff.specialistBusinessId) return [];
    const targetSlug = activeCategorySlug || selectedCategoryGroup.id;
    const sourceServices = allServices.length > 0 ? allServices : bizServices;
    return sourceServices.filter(
      (s) =>
        s.businessId === aff.specialistBusinessId &&
        s.isActive !== false &&
        (areServiceLinesCompatibleForAffiliation(s.categorySlug, targetSlug) ||
          s.category.trim() === selectedCategoryGroup.title.trim())
    );
  };

  const handleToggleSpecialistForCategory = (sp: SpecialistItem) => {
    if (!selectedCategoryGroup) return;
    const catTitle = selectedCategoryGroup.title.trim();
    const catSlug = activeCategorySlug;
    const catId = selectedCategoryGroup.id;
    const currentlyAssigned = isSpecialistAssignedToCategory(sp);

    const { nextSpecialties } = computeNextSpecialtiesForLineToggle(
      sp,
      catSlug || catId,
      catTitle
    );

    const sanitizedSpecialties = currentlyAssigned
      ? nextSpecialties.filter((t) => {
          const clean = t.trim();
          return (
            clean !== catTitle &&
            !(catSlug && areServiceLineSlugsEquivalent(clean, catSlug)) &&
            !areServiceLineSlugsEquivalent(clean, catId)
          );
        })
      : nextSpecialties;

    onUpdateSpecialist(sp.id, { specialties: sanitizedSpecialties });

    selectedServicesInCategory.forEach((srv) => {
      if (currentlyAssigned) {
        if (Array.isArray(srv.assignedSpecialistIds)) {
          onUpdateService(srv.id, {
            assignedSpecialistIds: srv.assignedSpecialistIds.filter(
              (id) => id !== sp.id
            ),
          });
        }
      } else if (Array.isArray(srv.assignedSpecialistIds)) {
        if (!srv.assignedSpecialistIds.includes(sp.id)) {
          onUpdateService(srv.id, {
            assignedSpecialistIds: [...srv.assignedSpecialistIds, sp.id],
          });
        }
      }
    });

    if (currentlyAssigned && expandedStaffServicesId === sp.id) {
      setExpandedStaffServicesId(null);
    }
  };

  const handleToggleInternalSpecialistSingleService = (
    sp: SpecialistItem,
    srv: ServiceItem
  ) => {
    if (!selectedCategoryGroup) return;
    const assignedInternalIds = bizSpecialists
      .filter((member) => isSpecialistAssignedToCategory(member))
      .map((member) => member.id);

    const baseAllowedIds = Array.isArray(srv.assignedSpecialistIds)
      ? srv.assignedSpecialistIds
      : assignedInternalIds;

    const currentlyOffered = baseAllowedIds.includes(sp.id);
    const nextAllowedIds = currentlyOffered
      ? baseAllowedIds.filter((id) => id !== sp.id)
      : Array.from(new Set([...baseAllowedIds, sp.id]));

    onUpdateService(srv.id, {
      assignedSpecialistIds: nextAllowedIds,
    });

    // اگر همه خدمات دسته برای این پرسنل خاموش شد، اتصال دسته هم برای او برداشته شود
    if (currentlyOffered) {
      const remainingCount = selectedServicesInCategory.filter((item) => {
        if (item.id === srv.id) return false;
        return doesInternalSpecialistOfferService(sp, item);
      }).length;
      if (remainingCount === 0) {
        const catTitle = selectedCategoryGroup.title.trim();
        const catSlug = activeCategorySlug;
        const catId = selectedCategoryGroup.id;
        onUpdateSpecialist(sp.id, {
          specialties: (sp.specialties || []).filter((t) => {
            const clean = t.trim();
            return (
              clean !== catTitle &&
              !(catSlug && areServiceLineSlugsEquivalent(clean, catSlug)) &&
              !areServiceLineSlugsEquivalent(clean, catId)
            );
          }),
        });
        setExpandedStaffServicesId(null);
      }
    }
  };

  const handleToggleAffiliationForCategory = (
    aff: BusinessSpecialistAffiliation
  ) => {
    if (!currentBiz || !selectedCategoryGroup || !onUpdateAffiliationSettings) {
      return;
    }
    const targetSlug = activeCategorySlug || selectedCategoryGroup.id;
    const currentlyAssigned = isAffiliationAssignedToCategory(aff);
    const currentSlugs = aff.allowedCategorySlugs || [];

    const nextAllowed = currentlyAssigned
      ? currentSlugs.filter(
          (slug) =>
            slug !== selectedCategoryGroup.id &&
            !areServiceLineSlugsEquivalent(slug, targetSlug) &&
            !areServiceLineSlugsEquivalent(slug, selectedCategoryGroup.id)
        )
      : Array.from(new Set([...currentSlugs, targetSlug]));

    void onUpdateAffiliationSettings({
      affiliationId: aff.id,
      actorBusinessId: currentBiz.id,
      patch: { allowedCategorySlugs: nextAllowed },
    });

    onShowToast(
      currentlyAssigned
        ? `دسترسی «${aff.specialistName}» به دسته «${selectedCategoryGroup.title}» برداشته شد.`
        : `«${aff.specialistName}» با حفظ منو و قیمت اختصاصی به دسته «${selectedCategoryGroup.title}» متصل شد ✓`
    );
  };

  const handleCreateQuickInternalStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz || !selectedCategoryGroup || !onAddSpecialist) return;
    const cleanName = quickStaffName.trim();
    const cleanRole =
      quickStaffRole.trim() || `متخصص ${selectedCategoryGroup.title}`;
    if (cleanName.length < 2) {
      onShowToast('لطفاً نام پرسنل را وارد کنید.', 'warning');
      return;
    }

    onAddSpecialist({
      businessId: currentBiz.id,
      slug: `staff-${Date.now()}`,
      fullName: cleanName,
      roleTitle: cleanRole,
      avatarUrl: currentBiz.avatarUrl || undefined,
      experienceYears: 3,
      rating: 4.9,
      reviewCount: 0,
      specialties: [selectedCategoryGroup.title.trim()],
      bio: `عضو تیم تخصصی ${currentBiz.name}`,
      isIndependent: false,
      isActive: true,
    });

    setQuickStaffName('');
    setQuickStaffRole('');
    setQuickStaffModalOpen(false);
    onShowToast(
      `«${cleanName}» به تیم سالن اضافه و به دسته «${selectedCategoryGroup.title}» متصل شد ✓`
    );
  };

  const assignedInternalCount = useMemo(
    () =>
      bizSpecialists.filter((sp) => isSpecialistAssignedToCategory(sp)).length,
    [bizSpecialists, selectedServicesInCategory, selectedCategoryGroup]
  );

  const assignedAffiliatedCount = useMemo(
    () =>
      activeHostAffiliations.filter((aff) =>
        isAffiliationAssignedToCategory(aff)
      ).length,
    [activeHostAffiliations, selectedCategoryGroup]
  );

  const assignedSpecialistsCount = assignedInternalCount + assignedAffiliatedCount;

  const handleCompleteCategorySetup = () => {
    if (!currentBiz || !selectedCategoryGroup) return;
    const pricedServices = selectedServicesInCategory.filter((srv) =>
      isServicePriceConfigured(srv)
    );
    if (pricedServices.length === 0) {
      onShowToast(
        'برای فعال‌سازی این دسته در رزرو آنلاین، ابتدا حداقل برای ۱ خدمت قیمت معتبر تعیین کنید.',
        'warning'
      );
      setWizardStep(2);
      return;
    }
    const nextCategorySlugs = Array.from(
      new Set([...activeCategoryIdSet, selectedCategoryGroup.id])
    );
    onUpdateBusinessProfile(
      currentBiz.id,
      {
        categorySlugs: nextCategorySlugs,
      },
      { silentToast: true }
    );

    let activatedCount = 0;
    pricedServices.forEach((srv) => {
      if (srv.isActive === false) {
        onUpdateService(srv.id, { isActive: true });
      }
      activatedCount += 1;
    });

    onShowToast(
      `دسته «${selectedCategoryGroup.title}» با ${toPersianDigits(activatedCount)} خدمت فعال و ذخیره شد ✓`
    );
    setViewMode('OVERVIEW');
  };

  // محاسبه شاخص آماده بودن دسته‌ها برای نمای ۱
  const overviewGroups = useMemo(() => {
    const ready: Array<{
      cat: OnboardingServiceCategoryGroup;
      catServices: ServiceItem[];
    }> = [];
    const incomplete: Array<{
      cat: OnboardingServiceCategoryGroup;
      catServices: ServiceItem[];
      isEmpty: boolean;
      missingPriceCount: number;
      completionPercent: number;
    }> = [];

    activeCategories.forEach((cat) => {
      const catServices = bizServices.filter(
        (s) =>
          isServiceSelectedInGuidedFlow(s) &&
          doesServiceBelongToGroup(s, cat, allCategories)
      );
      const missingPriceCount = catServices.filter(
        (s) => !isServicePriceConfigured(s)
      ).length;
      const isEmpty = catServices.length === 0;

      if (!isEmpty && missingPriceCount === 0) {
        ready.push({ cat, catServices });
      } else {
        const configuredCount = catServices.length - missingPriceCount;
        const completionPercent = isEmpty
          ? 20
          : Math.max(
              40,
              Math.min(
                90,
                Math.round((configuredCount / catServices.length) * 60 + 30)
              )
            );
        incomplete.push({
          cat,
          catServices,
          isEmpty,
          missingPriceCount,
          completionPercent,
        });
      }
    });

    return { ready, incomplete };
  }, [activeCategories, bizServices]);

  const configuredCountInSelected = selectedServicesInCategory.filter(
    isServicePriceConfigured
  ).length;
  const missingPriceCountInSelected =
    selectedServicesInCategory.length - configuredCountInSelected;

  return (
    <div
      data-testid="business-services-guided-flow"
      className="space-y-4 sm:space-y-5"
    >
      {/* نمای ۱: نمای کلی خدمات (ساده و خلوت فقط با دکمه افزودن خدمت) */}
      {viewMode === 'OVERVIEW' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 px-1">
            <h1 className="text-base sm:text-lg font-black text-[#061138]">
              خدمات شما در تایم‌تو
            </h1>

            <button
              type="button"
              onClick={() => setViewMode('TOGGLES')}
              data-testid="open-category-toggles-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap min-h-[40px] shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن خدمت</span>
            </button>
          </div>

          {overviewGroups.ready.length > 0 ? (
            <div className="space-y-2.5">
              {overviewGroups.ready.map(({ cat, catServices }) => (
                <div
                  key={cat.id}
                  data-testid={`service-cat-card-${cat.id}`}
                  className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF] px-4 py-3.5 flex items-center justify-between gap-3 transition-all"
                >
                  <button
                    type="button"
                    onClick={() => openCategoryWizard(cat.id, 1)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer"
                  >
                    <img
                      src={resolveCategory3DIcon(cat.id)}
                      alt={cat.title}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-2xl object-cover shrink-0 shadow-xs"
                    />
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                      <span className="text-sm sm:text-base font-black text-[#061138] truncate">
                        {cat.title}
                      </span>
                      <span className="text-xs font-extrabold text-[#0057FF]">
                        فعال ({toPersianDigits(catServices.length)})
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCategoryWizard(cat.id, 1)}
                    aria-label={`ویرایش دسته ${cat.title}`}
                    className="w-10 h-10 rounded-xl bg-[#F3F6FC] hover:bg-[#E0ECFF] text-[#061138] hover:text-[#0057FF] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {overviewGroups.incomplete.length > 0 ? (
            <section className="rounded-3xl bg-[#F1F5F9]/90 border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-extrabold text-[#64748B] whitespace-nowrap">
                  خدمات نیاز به تکمیل
                </span>
                <div className="h-px flex-1 border-b border-dashed border-[#CBD5E1]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {overviewGroups.incomplete.map(
                  ({ cat, isEmpty, completionPercent }) => (
                    <div
                      key={cat.id}
                      data-testid={`service-cat-card-${cat.id}`}
                      className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#D97706] overflow-hidden flex flex-col transition-all"
                    >
                      <div className="p-3.5 flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => openCategoryWizard(cat.id, 1)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer"
                        >
                          <img
                            src={resolveCategory3DIcon(cat.id)}
                            alt={cat.title}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-2xl object-cover shrink-0 shadow-xs"
                          />
                          <p className="text-sm font-black text-[#061138] truncate">
                            {cat.title}
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="w-9 h-9 rounded-full border-2 border-[#D97706]/60 bg-[#FFFBEB] text-[#B45309] text-[10px] font-black flex items-center justify-center tabular-nums">
                            {toPersianDigits(completionPercent)}٪
                          </span>
                          <button
                            type="button"
                            onClick={() => openCategoryWizard(cat.id, 1)}
                            aria-label={`ویرایش دسته ${cat.title}`}
                            className="w-9 h-9 rounded-xl bg-[#F3F6FC] hover:bg-[#E0ECFF] text-[#061138] hover:text-[#0057FF] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          openCategoryWizard(cat.id, isEmpty ? 1 : 2)
                        }
                        className="w-full px-3.5 py-2.5 bg-[#FFFBEB] hover:bg-[#FEF3C7] border-t border-[#FDE68A] flex items-center justify-between gap-2 text-xs font-extrabold text-[#B45309] cursor-pointer transition-colors"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                          <span>
                            {isEmpty ? 'نیاز به انتخاب خدمت' : 'نیازمند قیمت‌گذاری'}
                          </span>
                        </span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                )}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* نمای ۲: انتخاب دسته‌های خدمات و افزودن دسته جدید */}
      {viewMode === 'TOGGLES' ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('OVERVIEW')}
              aria-label="بازگشت به خدمات"
              className="w-9 h-9 rounded-xl bg-[#F3F6FC] hover:bg-[#E0ECFF] text-[#061138] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-[#061138] truncate">
                کدام دسته خدمات را انجام می‌دهید؟
              </h1>
            </div>
          </div>

          <section className="space-y-2.5">
            <div className="flex items-center gap-3 px-1">
              <h2 className="text-xs font-black text-[#64748B] whitespace-nowrap">
                دسته خدمات فعال ({toPersianDigits(activeCategories.length)})
              </h2>
              <div className="h-px flex-1 border-b border-dashed border-[#CBD5E1]" />
            </div>
            <div className="space-y-2">
              {activeCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-[#F4F7FF] border border-[#DBEAFE] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={resolveCategory3DIcon(cat.id)}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-xl object-cover shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-black text-[#061138] truncate">
                      {cat.title}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={true}
                    aria-label={`غیرفعال کردن ${cat.title}`}
                    onClick={() => handleToggleCategoryEnabled(cat.id)}
                    className="w-12 h-6.5 rounded-full bg-[#0057FF] hover:bg-[#0044CC] p-0.5 flex items-center justify-start transition-colors cursor-pointer shrink-0"
                  >
                    <span className="w-5.5 h-5.5 rounded-full bg-white shadow-xs" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {inactiveCategories.length > 0 ? (
            <section className="space-y-2.5">
              <div className="flex items-center gap-3 px-1">
                <h2 className="text-xs font-black text-[#64748B] whitespace-nowrap">
                  دسته خدمات غیرفعال ({toPersianDigits(inactiveCategories.length)})
                </h2>
                <div className="h-px flex-1 border-b border-dashed border-[#CBD5E1]" />
              </div>
              <div className="space-y-2">
                {inactiveCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-2xl bg-white border border-[#E2E8F0] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveCategory3DIcon(cat.id)}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-xl object-cover shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-bold text-[#334155] truncate">
                        {cat.title}
                      </span>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={false}
                      aria-label={`فعال کردن ${cat.title}`}
                      onClick={() => handleToggleCategoryEnabled(cat.id)}
                      className="w-12 h-6.5 rounded-full border-2 border-[#0057FF]/45 bg-white p-0.5 flex items-center justify-end transition-colors cursor-pointer shrink-0"
                    >
                      <span className="w-4.5 h-4.5 rounded-full bg-[#0057FF]/75" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <div className="sticky bottom-2 z-10 rounded-2xl bg-white/95 backdrop-blur-xs border border-[#E2E8F0] p-3 shadow-sm grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setNewCategoryTitleInput('');
                setNewCategoryModalOpen(true);
              }}
              data-testid="open-new-category-modal-btn"
              className="h-11 rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061138] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن دسته جدید</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('OVERVIEW')}
              className="h-11 rounded-2xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
            >
              ادامه
            </button>
          </div>
        </div>
      ) : null}

      {/* نمای ۳: جریان ۴ مرحله‌ای تنظیم هر دسته */}
      {viewMode === 'WIZARD' && selectedCategoryGroup ? (
        <div className="space-y-4">
          {/* هدر و گام‌شمار ۴ مرحله‌ای */}
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setViewMode('OVERVIEW')}
                aria-label="بازگشت به لیست دسته‌ها"
                className="w-9 h-9 rounded-xl bg-[#F3F6FC] hover:bg-[#E0ECFF] text-[#061138] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={resolveCategory3DIcon(selectedCategoryGroup.id)}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover shrink-0"
                />
                <h1 className="text-sm sm:text-base font-black text-[#061138] truncate">
                  {selectedCategoryGroup.title}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setViewMode('OVERVIEW')}
                aria-label="خانه خدمات"
                className="w-9 h-9 rounded-xl bg-[#F3F6FC] hover:bg-[#E0ECFF] text-[#061138] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {(() => {
                const wizardReadiness = resolveGuidedWizardReadiness({
                  wizardStep,
                  selectedCount: selectedServicesInCategory.length,
                  configuredCount: configuredCountInSelected,
                });
                return (
                  [
                    { step: 1 as WizardStep, label: 'خدمات' },
                    { step: 2 as WizardStep, label: 'قیمت و زمان' },
                    { step: 3 as WizardStep, label: 'پرسنل' },
                    { step: 4 as WizardStep, label: 'تکمیل' },
                  ] as const
                ).map((item) => {
                  const isActive = wizardStep === item.step;
                  const isDone =
                    item.step === 1
                      ? wizardReadiness.step1Done
                      : item.step === 2
                        ? wizardReadiness.step2Done
                        : item.step === 3
                          ? wizardReadiness.step3Done
                          : false;
                  const needsAttention =
                    (item.step === 1 && wizardStep > 1 && !wizardReadiness.step1Done) ||
                    (item.step === 2 && wizardReadiness.step2NeedsAttention);
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setWizardStep(item.step)}
                      className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#EFF6FF] border-[#0057FF] text-[#0057FF]'
                          : isDone
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                            : needsAttention
                              ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#B45309]'
                              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center tabular-nums ${
                          isActive
                            ? 'bg-[#0057FF] text-white'
                            : isDone
                              ? 'bg-[#059669] text-white'
                              : needsAttention
                                ? 'bg-[#F59E0B] text-white'
                                : 'bg-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : needsAttention ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          toPersianDigits(item.step)
                        )}
                      </span>
                      <span className="text-[11px] font-extrabold truncate max-w-full">
                        {item.label}
                      </span>
                    </button>
                  );
                });
              })()}
            </div>
          </div>

          {/* گام ۱: انتخاب خدمات دسته — فقط نام خدمات بدون نمایش قیمت یا زمان */}
          {wizardStep === 1 ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5">
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#061138]">
                    کدام کارهای «{selectedCategoryGroup.title}» را انجام می‌دهید؟
                  </h2>
                </div>

                <div className="space-y-2">
                  {selectedCategoryGroup.items.map((tpl) => {
                    const matched = servicesForSelectedCategory.find(
                      (s) => s.title.trim() === tpl.title.trim()
                    );
                    const isChecked = Boolean(
                      matched && isServiceSelectedInGuidedFlow(matched)
                    );
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          handleToggleTemplateSubservice(
                            tpl.title,
                            tpl.durationMinutes
                          )
                        }
                        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-right transition-all cursor-pointer ${
                          isChecked
                            ? 'bg-[#EFF6FF] border-[#0057FF] text-[#061138]'
                            : 'bg-white border-[#E2E8F0] hover:border-[#93C5FD] text-[#334155]'
                        }`}
                      >
                        <p className="text-xs sm:text-sm font-extrabold truncate min-w-0">
                          {tpl.title}
                        </p>

                        <span
                          className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isChecked
                              ? 'bg-[#0057FF] border-[#0057FF] text-white'
                              : 'bg-white border-[#CBD5E1] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    );
                  })}

                  {/* نمایش خدمات سفارشی اضافه‌شده توسط کاربر در این دسته (فقط نام خدمت) */}
                  {selectedServicesInCategory
                    .filter(
                      (srv) =>
                        !selectedCategoryGroup.items.some(
                          (tpl) => tpl.title.trim() === srv.title.trim()
                        )
                    )
                    .map((customSrv) => (
                      <div
                        key={customSrv.id}
                        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border bg-[#EFF6FF] border-[#0057FF] flex items-center justify-between gap-3"
                      >
                        <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate min-w-0">
                          {customSrv.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => onDeleteService(customSrv.id)}
                          aria-label={`حذف ${customSrv.title}`}
                          className="w-8 h-8 rounded-lg bg-white hover:bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              {/* کادر افزودن خدمت دلخواه */}
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#061138]">
                    {selectedCategoryGroup.items.length === 0
                      ? `افزودن خدمت در دسته «${selectedCategoryGroup.title}»`
                      : 'خدمتی که اینجا نیست (اختیاری)'}
                  </span>
                  <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                    {toPersianDigits(selectedServicesInCategory.length)} خدمت انتخاب شده
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  نام خدمت را همان‌طور بنویسید که به مشتری می‌گویید:
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customSubserviceInput}
                    onChange={(e) => setCustomSubserviceInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSubservice();
                      }
                    }}
                    placeholder="مثلاً ماساژ ریلکسی یا کادر ابرو..."
                    className="flex-1 min-w-0 h-11 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] px-3 text-xs font-bold text-[#061138] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSubservice}
                    className="h-11 px-4 rounded-xl bg-[#061138] hover:bg-[#0B1E5B] text-[#00E5FF] text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    افزودن
                  </button>
                </div>

                {onOpenProAddService ? (
                  <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#64748B]">
                      پکیج چندمرحله‌ای در «{selectedCategoryGroup.title}»:
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenProAddService(
                          selectedCategoryGroup.title,
                          selectedCategoryGroup.categorySlug ||
                            selectedCategoryGroup.id,
                          'PACKAGE'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#0057FF] text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>ساخت پکیج چندمرحله‌ای</span>
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onShowToast('تغییرات شما ذخیره شد ✓');
                    setViewMode('OVERVIEW');
                  }}
                  className="text-xs font-bold text-[#475569] hover:text-[#061138] px-3 py-2 cursor-pointer"
                >
                  ذخیره و ادامه بعداً
                </button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setWizardStep(2)}
                >
                  <span>ادامه به قیمت و زمان</span>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ) : null}

          {/* گام ۲: قیمت و زمان حرفه‌ای (آکاردئون شماره‌گذاری‌شده + ویرایش کامل حرفه‌ای) */}
          {wizardStep === 2 ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-2.5">
                <h2 className="text-sm sm:text-base font-black text-[#061138]">
                  قیمت و زمان خدمات را تعیین کنید
                </h2>
                {onOpenProAddService ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenProAddService(
                        selectedCategoryGroup.title,
                        selectedCategoryGroup.categorySlug ||
                          selectedCategoryGroup.id,
                        'PACKAGE'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#0057FF] text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ساخت پکیج چندمرحله‌ای</span>
                  </button>
                ) : null}
              </div>

              {selectedServicesInCategory.length === 0 ? (
                <div className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] p-6 text-center space-y-3">
                  <p className="text-xs font-bold text-[#475569]">
                    هنوز خدمتی در دسته «{selectedCategoryGroup.title}» انتخاب نشده است.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setWizardStep(1)}
                  >
                    بازگشت به انتخاب خدمات
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedServicesInCategory.map((s, idx) => {
                    const isExpanded = expandedStep2ServiceId === s.id;
                    const missingPrice = !isServicePriceConfigured(s);
                    const isActiveService = s.isActive !== false;
                    const hasStages = Boolean(
                      s.packageIncludes && s.packageIncludes.length > 0
                    );
                    const hasAddons = Boolean(s.addons && s.addons.length > 0);
                    const meaningfulDesc = getMeaningfulServiceDescription(s);

                    return (
                      <div
                        key={s.id}
                        data-testid={`wizard-price-row-${s.id}`}
                        className={`rounded-2xl bg-white border overflow-hidden transition-all ${
                          isExpanded
                            ? 'border-[#0057FF] shadow-xs'
                            : missingPrice
                              ? 'border-[#FCD34D] hover:border-[#D97706]'
                              : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedStep2ServiceId((prev) =>
                              prev === s.id ? null : s.id
                            )
                          }
                          className="w-full p-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5 text-right cursor-pointer"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-md bg-[#F1F5F9] text-[#64748B] text-[10px] font-black tabular-nums shrink-0">
                                {toPersianDigits(idx + 1)}
                              </span>
                              <p className="font-extrabold text-[#061138] text-xs sm:text-sm truncate">
                                {s.title}
                              </p>
                              {missingPrice ? (
                                <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309] shrink-0">
                                  بدون قیمت
                                </span>
                              ) : !isActiveService ? (
                                <span className="rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 shrink-0">
                                  غیرفعال
                                </span>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] truncate">
                              <span className="font-semibold text-[#475569] truncate">
                                {s.category}
                              </span>
                              <span className="text-[#CBD5E1]">•</span>
                              <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                                <Clock className="w-3 h-3 text-[#94A3B8]" />
                                {formatDurationMinutes(s.durationMinutes)}
                              </span>
                              {hasStages ? (
                                <>
                                  <span className="text-[#CBD5E1] hidden sm:inline">
                                    •
                                  </span>
                                  <span className="hidden sm:inline text-[#059669] font-bold shrink-0">
                                    پکیج {toPersianDigits(s.packageIncludes!.length)} مرحله‌ای
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-xs sm:text-sm font-black tabular-nums whitespace-nowrap ${
                                missingPrice
                                  ? 'text-[#D97706]'
                                  : 'text-[#0057FF]'
                              }`}
                            >
                              {missingPrice
                                ? 'تعیین قیمت'
                                : formatServicePriceShort(s)}
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-[#0057FF]' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {isExpanded ? (
                          <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-3 border-t border-[#EEF2F7] bg-[#FAFBFD] space-y-3.5">
                            {meaningfulDesc || hasStages || hasAddons ? (
                              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 space-y-2.5">
                                {meaningfulDesc ? (
                                  <p className="text-xs text-[#475569] leading-relaxed">
                                    {meaningfulDesc}
                                  </p>
                                ) : null}

                                {hasStages ? (
                                  <div className="space-y-1.5">
                                    <span className="text-[11px] font-extrabold text-[#059669] block">
                                      مراحل پکیج ({toPersianDigits(s.packageIncludes!.length)} مرحله):
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {s.packageIncludes!.map((inc) => (
                                        <span
                                          key={inc}
                                          className="px-2 py-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#334155]"
                                        >
                                          • {inc}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}

                                {hasAddons ? (
                                  <div className="space-y-1.5 pt-1 border-t border-[#F1F5F9]">
                                    <span className="text-[11px] font-extrabold text-[#0057FF] block">
                                      افزودنی‌های پیشنهادی:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {s.addons!.map((ad) => (
                                        <span
                                          key={ad.id}
                                          className="px-2 py-0.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#061138] tabular-nums"
                                        >
                                          +{ad.title} ({formatPriceToman(ad.priceToman)})
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            ) : null}

                            {/* کنترل سریع تعرفه، زمان و وضعیت */}
                            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold text-[#334155]">
                                  تنظیم سریع تعرفه و وضعیت
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateService(s.id, {
                                      isActive: !isActiveService,
                                    })
                                  }
                                  className="cursor-pointer"
                                >
                                  <StatusBadge
                                    label={
                                      isActiveService ? 'فعال در رزرو' : 'غیرفعال'
                                    }
                                    tone={
                                      isActiveService ? 'success' : 'neutral'
                                    }
                                  />
                                </button>
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F1F5F9] p-1 self-start">
                                  {(
                                    [
                                      { id: 'FIXED', label: 'ثابت' },
                                      { id: 'RANGE', label: 'بازه‌ای' },
                                      { id: 'STARTING_FROM', label: 'پایه از...' },
                                    ] as const
                                  ).map((modeOpt) => {
                                    const activeMode =
                                      (s.pricingType || 'FIXED') === modeOpt.id;
                                    return (
                                      <button
                                        key={modeOpt.id}
                                        type="button"
                                        onClick={() => {
                                          const base =
                                            s.priceToman > 0 ? s.priceToman : 0;
                                          onUpdateService(s.id, {
                                            requiresConsultation: false,
                                            pricingType: modeOpt.id,
                                            maxPriceToman:
                                              modeOpt.id === 'RANGE'
                                                ? s.maxPriceToman &&
                                                  s.maxPriceToman > base
                                                  ? s.maxPriceToman
                                                  : base > 0
                                                    ? Math.round(base * 1.5)
                                                    : undefined
                                                : undefined,
                                          });
                                        }}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-all ${
                                          activeMode
                                            ? 'bg-white text-[#0057FF] shadow-2xs'
                                            : 'text-[#64748B] hover:text-[#061138]'
                                        }`}
                                      >
                                        {modeOpt.label}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    type="text"
                                    dir="ltr"
                                    inputMode="numeric"
                                    aria-label={`قیمت پایه ${s.title}`}
                                    placeholder="مبلغ (تومان)"
                                    value={
                                      s.priceToman > 0
                                        ? formatNumericInputWithCommas(
                                            String(s.priceToman)
                                          )
                                        : ''
                                    }
                                    onChange={(e) => {
                                      const nextPrice = parseNumericInput(
                                        e.target.value
                                      );
                                      if (nextPrice >= 0) {
                                        onUpdateService(s.id, {
                                          requiresConsultation: false,
                                          priceToman: nextPrice,
                                          ...(nextPrice > 0
                                            ? { isActive: true }
                                            : {}),
                                        });
                                      }
                                    }}
                                    className="w-28 px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] text-xs font-black text-[#061138] tabular-nums text-left outline-none transition-colors"
                                  />
                                  {s.pricingType === 'RANGE' ? (
                                    <>
                                      <span className="text-[11px] font-bold text-[#64748B]">
                                        تا
                                      </span>
                                      <input
                                        type="text"
                                        dir="ltr"
                                        inputMode="numeric"
                                        aria-label={`سقف قیمت ${s.title}`}
                                        placeholder="سقف"
                                        value={
                                          s.maxPriceToman || s.priceToman > 0
                                            ? formatNumericInputWithCommas(
                                                String(
                                                  s.maxPriceToman ||
                                                    s.priceToman
                                                )
                                              )
                                            : ''
                                        }
                                        onChange={(e) => {
                                          const nextMax = parseNumericInput(
                                            e.target.value
                                          );
                                          if (nextMax >= 0) {
                                            onUpdateService(s.id, {
                                              maxPriceToman: nextMax,
                                            });
                                          }
                                        }}
                                        className="w-28 px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] text-xs font-black text-[#061138] tabular-nums text-left outline-none transition-colors"
                                      />
                                    </>
                                  ) : null}
                                  <span className="text-[11px] font-bold text-[#64748B]">
                                    تومان
                                  </span>
                                </div>
                              </div>

                              {/* تنظیم سریع مدت زمان */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
                                <span className="text-[11px] font-bold text-[#64748B]">
                                  مدت زمان انجام کار:
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[15, 30, 45, 60, 90, 120].map((mins) => (
                                    <button
                                      key={mins}
                                      type="button"
                                      onClick={() =>
                                        onUpdateService(s.id, {
                                          durationMinutes: mins,
                                        })
                                      }
                                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold tabular-nums cursor-pointer transition-colors ${
                                        s.durationMinutes === mins
                                          ? 'bg-[#061138] text-[#00E5FF]'
                                          : 'bg-[#F1F5F9] text-[#475569] hover:text-[#061138]'
                                      }`}
                                    >
                                      {formatDurationMinutes(mins)}
                                    </button>
                                  ))}
                                  <input
                                    type="number"
                                    dir="ltr"
                                    min={10}
                                    max={480}
                                    aria-label={`مدت زمان ${s.title} به دقیقه`}
                                    value={s.durationMinutes}
                                    onChange={(e) => {
                                      const val = parseNumericInput(
                                        e.target.value
                                      );
                                      if (val >= 10 && val <= 480) {
                                        onUpdateService(s.id, {
                                          durationMinutes: val,
                                        });
                                      }
                                    }}
                                    className="w-16 px-2 py-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[11px] font-black text-[#061138] tabular-nums text-center outline-none focus:border-[#0057FF]"
                                  />
                                  <span className="text-[10px] font-bold text-[#64748B]">
                                    دقیقه
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* نوار پایین: ویرایش کامل (مودال حرفه‌ای) و حذف */}
                            <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => onOpenProEditService(s)}
                                aria-label={`ویرایش ${s.title}`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>ویرایش کامل</span>
                              </Button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteService(s)}
                                aria-label={`حذف ${s.title}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف</span>
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setWizardStep(1)}
                >
                  بازگشت
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setWizardStep(3)}
                >
                  <span>ادامه به انتخاب پرسنل</span>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ) : null}

          {/* گام ۳: اختصاص پرسنل داخلی و متخصصان مستقل به دسته و خدمات */}
          {wizardStep === 3 ? (
            <div className="space-y-4">
              {ownerSpecialist ? (
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-black text-[#061138]">
                      خودتان هم کارهای «{selectedCategoryGroup.title}» را انجام می‌دهید؟
                    </h2>

                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isSpecialistAssignedToCategory(ownerSpecialist)) {
                            handleToggleSpecialistForCategory(ownerSpecialist);
                          }
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                          isSpecialistAssignedToCategory(ownerSpecialist)
                            ? 'bg-[#0057FF] text-white'
                            : 'bg-[#F1F5F9] text-[#475569] hover:text-[#061138]'
                        }`}
                      >
                        بله
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isSpecialistAssignedToCategory(ownerSpecialist)) {
                            handleToggleSpecialistForCategory(ownerSpecialist);
                          }
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                          !isSpecialistAssignedToCategory(ownerSpecialist)
                            ? 'bg-[#061138] text-white'
                            : 'bg-[#F1F5F9] text-[#475569] hover:text-[#061138]'
                        }`}
                      >
                        خیر
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#0057FF]" />
                      <h3 className="text-xs sm:text-sm font-black text-[#061138] tabular-nums">
                        متخصصان این دسته‌بندی ({toPersianDigits(assignedSpecialistsCount)} نفر)
                      </h3>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      می‌توانید چند پرسنل داخلی و متخصص مستقل را هم‌زمان برای این لاین فعال کنید.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {onAddSpecialist ? (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickStaffName('');
                          setQuickStaffRole('');
                          setQuickStaffModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>افزودن پرسنل سریع</span>
                      </button>
                    ) : null}
                    <Link
                      to="/app/staff"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#475569] hover:text-[#0057FF] whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>مدیریت کامل تیم</span>
                    </Link>
                  </div>
                </div>

                {/* بخش پرسنل داخلی سالن */}
                <div className="space-y-2">
                  {activeHostAffiliations.length > 0 ? (
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-[#64748B] pb-0.5">
                      <span>پرسنل داخلی سالن</span>
                      <span>تعرفه از منوی سالن</span>
                    </div>
                  ) : null}

                  {bizSpecialists.length === 0 ? (
                    <p className="text-xs text-[#64748B] py-2">
                      هنوز پرسنل داخلی ثبت نشده است؛ با «افزودن پرسنل سریع» همکار خود را ثبت کنید.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {bizSpecialists.map((sp) => {
                        const assigned = isSpecialistAssignedToCategory(sp);
                        const offeredServicesCount = assigned
                          ? selectedServicesInCategory.filter((srv) =>
                              doesInternalSpecialistOfferService(sp, srv)
                            ).length
                          : 0;
                        const isServicesOpen = expandedStaffServicesId === sp.id;

                        return (
                          <div
                            key={sp.id}
                            className={`rounded-xl border transition-all overflow-hidden ${
                              assigned
                                ? 'bg-[#EFF6FF]/60 border-[#0057FF]'
                                : 'bg-white border-[#E2E8F0] hover:border-[#93C5FD]'
                            }`}
                          >
                            <div className="min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleToggleSpecialistForCategory(sp)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer"
                              >
                                <span
                                  className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                    assigned
                                      ? 'bg-[#0057FF] border-[#0057FF] text-white'
                                      : 'bg-white border-[#CBD5E1] text-transparent'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                                    {sp.fullName}
                                  </p>
                                  <p className="text-[11px] text-[#64748B] truncate tabular-nums">
                                    {sp.roleTitle}
                                    {assigned &&
                                    selectedServicesInCategory.length > 0 ? (
                                      <span>
                                        {' '}
                                        · {toPersianDigits(offeredServicesCount)} از{' '}
                                        {toPersianDigits(
                                          selectedServicesInCategory.length
                                        )}{' '}
                                        خدمت
                                      </span>
                                    ) : null}
                                  </p>
                                </div>
                              </button>

                              {assigned &&
                              selectedServicesInCategory.length > 1 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedStaffServicesId((prev) =>
                                      prev === sp.id ? null : sp.id
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#BFDBFE] hover:border-[#0057FF] text-[11px] font-extrabold text-[#0057FF] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                                >
                                  <span>محدود کردن خدمات</span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform ${
                                      isServicesOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              ) : null}
                            </div>

                            {assigned && isServicesOpen ? (
                              <div className="px-3.5 pb-3 pt-2.5 border-t border-[#DBEAFE] bg-white space-y-2">
                                <p className="text-[11px] font-bold text-[#475569]">
                                  خدماتی که «{sp.fullName}» در این دسته انجام می‌دهد:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedServicesInCategory.map((srv) => {
                                    const isOffered =
                                      doesInternalSpecialistOfferService(sp, srv);
                                    return (
                                      <button
                                        key={srv.id}
                                        type="button"
                                        onClick={() =>
                                          handleToggleInternalSpecialistSingleService(
                                            sp,
                                            srv
                                          )
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                          isOffered
                                            ? 'bg-[#0057FF] border-[#0057FF] text-white'
                                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1]'
                                        }`}
                                      >
                                        <span>{isOffered ? '✓' : '+'}</span>
                                        <span>{srv.title}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* بخش متخصصان مستقل متصل (حفظ منو و تعرفه اختصاصی خودشان) */}
                {activeHostAffiliations.length > 0 ? (
                  <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-[#64748B]">
                      <span>متخصصان مستقل متصل</span>
                      <span>با حفظ منو و تعرفه پروفایل خودشان</span>
                    </div>

                    <div className="space-y-2">
                      {activeHostAffiliations.map((aff) => {
                        const isAffAssigned = isAffiliationAssignedToCategory(aff);
                        const specBiz = aff.specialistBusinessId
                          ? allBusinesses.find(
                              (b) => b.id === aff.specialistBusinessId
                            )
                          : undefined;
                        const ownServices = getAffiliationOwnCategoryServices(aff);

                        return (
                          <button
                            key={aff.id}
                            type="button"
                            onClick={() => handleToggleAffiliationForCategory(aff)}
                            className={`w-full min-h-[50px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-right transition-all cursor-pointer ${
                              isAffAssigned
                                ? 'bg-[#ECFDF5]/70 border-[#059669]'
                                : 'bg-white border-[#E2E8F0] hover:border-[#6EE7B7]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                  isAffAssigned
                                    ? 'bg-[#059669] border-[#059669] text-white'
                                    : 'bg-white border-[#CBD5E1] text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                                  {specBiz?.ownerName ||
                                    specBiz?.name ||
                                    aff.specialistName}
                                </p>
                                <p className="text-[11px] text-[#475569] truncate tabular-nums">
                                  متخصص مستقل · منو و قیمت اختصاصی
                                  {ownServices.length > 0
                                    ? ` · ${toPersianDigits(ownServices.length)} خدمت آماده`
                                    : ''}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {assignedSpecialistsCount === 0 &&
                selectedServicesInCategory.length > 0 ? (
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] p-3 flex items-start gap-2 text-xs text-[#92400E]">
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                    <span>
                      هنوز متخصصی برای این دسته انتخاب نشده است؛ در صورت تایید بدون متخصص، رزروها به مدیر سالن تخصیص می‌یابد.
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setWizardStep(2)}
                >
                  بازگشت
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setWizardStep(4)}
                >
                  <span>مشاهده خلاصه و تکمیل</span>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ) : null}

          {/* گام ۴: تکمیل و فعال‌سازی */}
          {wizardStep === 4 ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-l from-[#061138] via-[#0B1E5B] to-[#0057FF] text-white p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-[#00E5FF] text-[#061138] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </span>
                  <div className="space-y-0.5">
                    <h2 className="text-base font-black text-white">
                      تکمیل تنظیمات «{selectedCategoryGroup.title}»
                    </h2>
                    <p className="text-xs text-sky-100/85">
                      {configuredCountInSelected > 0
                        ? 'آماده فعال‌سازی در ویترین رزرو آنلاین تایم‌تو'
                        : 'برای فعال‌سازی در رزرو آنلاین، ابتدا حداقل برای ۱ خدمت قیمت تعیین کنید'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-white/10 border border-white/15 p-3 space-y-0.5">
                    <span className="text-[11px] text-sky-200 block">
                      وضعیت تعرفه و زمان
                    </span>
                    <p className="text-sm font-black text-white tabular-nums">
                      {toPersianDigits(configuredCountInSelected)} از{' '}
                      {toPersianDigits(selectedServicesInCategory.length)} خدمت آماده رزرو
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/15 p-3 space-y-0.5">
                    <span className="text-[11px] text-sky-200 block">
                      تیم اجرایی این لاین
                    </span>
                    <p className="text-sm font-black text-white tabular-nums">
                      {assignedSpecialistsCount > 0
                        ? `${toPersianDigits(assignedSpecialistsCount)} متخصص فعال`
                        : 'مدیریت مستقیم سالن'}
                    </p>
                  </div>
                </div>
              </div>

              {missingPriceCountInSelected > 0 ? (
                <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-extrabold text-[#92400E]">
                        {toPersianDigits(missingPriceCountInSelected)} خدمت هنوز قیمت ندارد
                      </p>
                      <p className="text-[11px] text-[#78350F]">
                        خدمات بدون قیمت به‌صورت پیش‌نویس می‌مانند و تا زمان تعیین قیمت برای مشتری نمایش داده نمی‌شوند.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#FCD34D] text-xs font-extrabold text-[#92400E] cursor-pointer whitespace-nowrap"
                  >
                    تکمیل قیمت‌ها
                  </button>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setWizardStep(3)}
                >
                  بازگشت
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={configuredCountInSelected === 0}
                  onClick={handleCompleteCategorySetup}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {configuredCountInSelected > 0
                      ? 'فعال کن و ذخیره'
                      : 'ابتدا قیمت تعیین کنید'}
                  </span>
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* مودال «دستهٔ جدید» */}
      <Modal
        isOpen={newCategoryModalOpen}
        onClose={() => setNewCategoryModalOpen(false)}
        title="دستهٔ جدید"
      >
        <form onSubmit={handleCreateCustomCategory} className="space-y-4 text-right">
          <p className="text-xs text-[#64748B]">
            نام دسته را همان‌طور بنویسید که مشتری می‌شناسد.
          </p>
          <input
            type="text"
            autoFocus
            value={newCategoryTitleInput}
            onChange={(e) => setNewCategoryTitleInput(e.target.value)}
            placeholder="مثلاً ماساژ"
            className="w-full h-12 rounded-2xl border border-[#CBD5E1] focus:border-[#0057FF] bg-white px-4 text-sm font-bold text-[#061138] outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={newCategoryTitleInput.trim().length < 2}
            className="w-full h-12 rounded-2xl bg-[#0057FF] hover:bg-[#0044CC] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed text-white text-sm font-black transition-colors cursor-pointer"
          >
            ساختن
          </button>
        </form>
      </Modal>

      {/* مودال افزودن سریع پرسنل داخلی در گام ۳ */}
      <Modal
        isOpen={quickStaffModalOpen}
        onClose={() => setQuickStaffModalOpen(false)}
        title={`افزودن پرسنل برای دسته «${selectedCategoryGroup?.title || ''}»`}
      >
        <form
          onSubmit={handleCreateQuickInternalStaff}
          className="space-y-3.5 text-right"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-[#061138]">
              نام و نام خانوادگی همکار
            </label>
            <input
              type="text"
              autoFocus
              value={quickStaffName}
              onChange={(e) => setQuickStaffName(e.target.value)}
              placeholder="مثلاً: سارا محمدی"
              className="w-full h-11 rounded-xl border border-[#CBD5E1] focus:border-[#0057FF] bg-white px-3.5 text-sm font-bold text-[#061138] outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-[#061138]">
              سمت یا تخصص (اختیاری)
            </label>
            <input
              type="text"
              value={quickStaffRole}
              onChange={(e) => setQuickStaffRole(e.target.value)}
              placeholder={`مثلاً: متخصص ${selectedCategoryGroup?.title || ''}`}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] focus:border-[#0057FF] bg-white px-3.5 text-sm font-bold text-[#061138] outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuickStaffModalOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={quickStaffName.trim().length < 2}
            >
              ثبت و اتصال به این دسته
            </Button>
          </div>
        </form>
      </Modal>

      {/* تایید حذف سریع از گام ۲ */}
      <Modal
        isOpen={Boolean(confirmDeleteService)}
        onClose={() => setConfirmDeleteService(null)}
        title="حذف خدمت"
      >
        <div className="space-y-4 text-right">
          <p className="text-xs sm:text-sm text-[#334155]">
            آیا از حذف خدمت «{confirmDeleteService?.title}» اطمینان دارید؟
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmDeleteService(null)}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                if (confirmDeleteService) {
                  onDeleteService(confirmDeleteService.id);
                  setConfirmDeleteService(null);
                }
              }}
            >
              بله، حذف شود
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
