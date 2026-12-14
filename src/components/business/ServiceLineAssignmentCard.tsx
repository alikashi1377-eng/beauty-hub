import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Layers,
  Plus,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  BusinessItem,
  BusinessSpecialistAffiliation,
  ServiceItem,
  SpecialistItem,
} from '../../types';
import {
  areServiceLineSlugsEquivalent,
  buildBusinessServiceLineOptions,
  createCustomServiceLineSlug,
  getServiceLineLabel,
  resolveInternalSpecialistMatchedLineSlugs,
} from '../../utils/clinicAffiliationLogic';
import { toPersianDigits } from '../../utils/formatters';
import { Button } from '../ui/Button';

export interface ServiceLineAssignmentCardProps {
  business: BusinessItem;
  services: ServiceItem[];
  internalSpecialists: SpecialistItem[];
  affiliations: BusinessSpecialistAffiliation[];
  allBusinesses: BusinessItem[];
  onToggleInternalSpecialistLine: (
    specialist: SpecialistItem,
    lineSlug: string,
    lineLabel: string
  ) => void;
  onToggleAffiliatedSpecialistLine: (
    affiliation: BusinessSpecialistAffiliation,
    lineSlug: string
  ) => void;
  onAddCustomLineToBusiness?: (newSlug: string, label: string) => void;
  onOpenAddStaffForLine?: (lineSlug: string, lineLabel: string) => void;
  compact?: boolean;
  defaultCollapsed?: boolean;
}

interface AssignableSpecialistEntry {
  key: string;
  id: string;
  fullName: string;
  roleTitle: string;
  kind: 'INTERNAL' | 'AFFILIATED';
  assignedSlugs: string[];
  internalRef?: SpecialistItem;
  affiliationRef?: BusinessSpecialistAffiliation;
}

export const ServiceLineAssignmentCard: React.FC<
  ServiceLineAssignmentCardProps
> = ({
  business,
  services,
  internalSpecialists,
  affiliations,
  allBusinesses,
  onToggleInternalSpecialistLine,
  onToggleAffiliatedSpecialistLine,
  onAddCustomLineToBusiness,
  onOpenAddStaffForLine,
  compact = false,
  defaultCollapsed = false,
}) => {
  const [isCardExpanded, setIsCardExpanded] = useState<boolean>(!defaultCollapsed);
  const [expandedLineSlug, setExpandedLineSlug] = useState<string | null>(null);
  const [newLineInput, setNewLineInput] = useState('');

  const lineOptions = useMemo(
    () => buildBusinessServiceLineOptions(business, services),
    [business, services]
  );

  const assignableSpecialists = useMemo<AssignableSpecialistEntry[]>(() => {
    const activeAffs = (affiliations || []).filter(
      (a) => a.hostBusinessId === business.id && a.status === 'ACTIVE'
    );
    const seenAffBizIds = new Set(
      activeAffs
        .map((a) => a.specialistBusinessId)
        .filter((id): id is string => Boolean(id))
    );

    const list: AssignableSpecialistEntry[] = [];

    for (const aff of activeAffs) {
      const specBiz = aff.specialistBusinessId
        ? allBusinesses.find((b) => b.id === aff.specialistBusinessId)
        : undefined;
      list.push({
        key: `aff:${aff.id}`,
        id: aff.id,
        fullName: specBiz?.ownerName || specBiz?.name || aff.specialistName,
        roleTitle: aff.roleTitle || specBiz?.typeLabel || 'متخصص همکار مستقل',
        kind: 'AFFILIATED',
        assignedSlugs: aff.allowedCategorySlugs || [],
        affiliationRef: aff,
      });
    }

    const hostInternal = (internalSpecialists || []).filter(
      (sp) =>
        (sp.businessId === business.id ||
          (Boolean(business.slug) && sp.businessId === business.slug)) &&
        sp.isActive !== false &&
        (!sp.linkedSpecialistBusinessId ||
          !seenAffBizIds.has(sp.linkedSpecialistBusinessId))
    );

    for (const sp of hostInternal) {
      list.push({
        key: `int:${sp.id}`,
        id: sp.id,
        fullName: sp.fullName,
        roleTitle: sp.roleTitle || 'پرسنل داخلی',
        kind: 'INTERNAL',
        assignedSlugs: sp.specialties || [],
        internalRef: sp,
      });
    }

    return list;
  }, [affiliations, allBusinesses, business.id, business.slug, internalSpecialists]);

  const isSpecialistAssignedToLine = (
    spec: AssignableSpecialistEntry,
    lineSlug: string,
    lineLabel: string
  ): boolean => {
    if (spec.kind === 'AFFILIATED') {
      return spec.assignedSlugs.some((slug) =>
        areServiceLineSlugsEquivalent(slug, lineSlug)
      );
    }
    const matchedSlugs = spec.internalRef
      ? resolveInternalSpecialistMatchedLineSlugs(spec.internalRef)
      : [];
    return (
      matchedSlugs.some((slug) =>
        areServiceLineSlugsEquivalent(slug, lineSlug)
      ) ||
      spec.assignedSlugs.some(
        (item) =>
          areServiceLineSlugsEquivalent(item, lineSlug) ||
          item.trim() === lineLabel.trim()
      )
    );
  };

  const handleAddLine = () => {
    const slug = createCustomServiceLineSlug(newLineInput);
    if (!slug || !onAddCustomLineToBusiness) return;
    onAddCustomLineToBusiness(slug, getServiceLineLabel(slug));
    setNewLineInput('');
    setExpandedLineSlug(slug);
  };

  const unassignedCount = lineOptions.filter(
    (line) =>
      assignableSpecialists.filter((sp) =>
        isSpecialistAssignedToLine(sp, line.categorySlug, line.label)
      ).length === 0
  ).length;

  return (
    <div
      className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 sm:px-5 sm:py-3.5 space-y-3 transition-all"
      data-testid="service-line-assignment-card"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsCardExpanded((prev) => !prev)}
          aria-expanded={isCardExpanded}
          className="flex items-center gap-3 min-w-0 text-right cursor-pointer group flex-1"
        >
          <span className="w-9 h-9 rounded-xl bg-[#F3F6FC] text-[#0057FF] flex items-center justify-center shrink-0">
            <Layers className="w-[18px] h-[18px]" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-xs sm:text-sm font-extrabold text-[#061138] group-hover:text-[#0057FF] transition-colors truncate">
              تخصیص لاین‌های خدماتی به متخصصان
            </h2>
            <p className="text-[11px] font-medium text-[#64748B] truncate tabular-nums">
              {toPersianDigits(lineOptions.length)} لاین ·{' '}
              {toPersianDigits(assignableSpecialists.length)} متخصص فعال
              {unassignedCount > 0 ? (
                <span className="text-[#B45309] font-bold">
                  {' '}
                  · {toPersianDigits(unassignedCount)} بدون متخصص
                </span>
              ) : null}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {compact ? (
            <Link
              to="/app/staff"
              className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
            >
              مدیریت تیم ←
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setIsCardExpanded((prev) => !prev)}
            aria-label={isCardExpanded ? 'جمع کردن تخصیص لاین‌ها' : 'باز کردن تخصیص لاین‌ها'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#0057FF]/30 text-xs font-bold text-[#061138] cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>{isCardExpanded ? 'بستن' : 'تنظیم لاین‌ها'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#64748B] transition-transform ${
                isCardExpanded ? 'rotate-180 text-[#0057FF]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {isCardExpanded ? (
        <div className="space-y-3 pt-3 border-t border-[#F1F5F9]">
          {assignableSpecialists.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-[#0057FF] shrink-0" />
                <p className="text-xs font-bold text-[#334155]">
                  ابتدا یک متخصص ثبت یا دعوت کنید.
                </p>
              </div>
              {onOpenAddStaffForLine ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    onOpenAddStaffForLine(
                      lineOptions[0]?.categorySlug || 'hair-color',
                      lineOptions[0]?.label || 'خدمات زیبایی'
                    )
                  }
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>افزودن متخصص</span>
                </Button>
              ) : (
                <Link to="/app/staff">
                  <Button variant="primary" size="sm">
                    <Users className="w-3.5 h-3.5" />
                    <span>افزودن متخصص</span>
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {lineOptions.map((line) => {
                const assignedList = assignableSpecialists.filter((sp) =>
                  isSpecialistAssignedToLine(sp, line.categorySlug, line.label)
                );
                const remainingCount =
                  assignableSpecialists.length - assignedList.length;
                const isExpanded = expandedLineSlug === line.categorySlug;

                return (
                  <div
                    key={line.categorySlug}
                    className={`rounded-xl border p-3 transition-all ${
                      isExpanded
                        ? 'border-[#0057FF] bg-[#F8FAFF]'
                        : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-xs sm:text-[13px] font-extrabold text-[#061138] truncate">
                          {line.label}
                        </span>
                        <span className="text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`text-[11px] font-bold tabular-nums shrink-0 ${
                            assignedList.length > 0
                              ? 'text-[#0057FF]'
                              : 'text-[#94A3B8]'
                          }`}
                        >
                          {assignedList.length > 0
                            ? `${toPersianDigits(assignedList.length)} نفر`
                            : 'خالی'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLineSlug((prev) =>
                            prev === line.categorySlug ? null : line.categorySlug
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                          isExpanded
                            ? 'bg-[#061138] text-white'
                            : 'bg-[#F3F6FC] text-[#0057FF] hover:bg-[#E0ECFF]'
                        }`}
                      >
                        {isExpanded
                          ? 'بستن'
                          : assignedList.length > 0
                            ? 'مدیریت'
                            : '+ انتخاب'}
                      </button>
                    </div>

                    {assignedList.length > 0 ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {assignedList.map((sp) => (
                          <span
                            key={sp.key}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              sp.kind === 'AFFILIATED'
                                ? 'bg-[#ECFDF5] text-[#065F46]'
                                : 'bg-[#F1F5F9] text-[#334155]'
                            }`}
                          >
                            <UserCheck className="w-3 h-3 text-[#0057FF] shrink-0" />
                            <span>{sp.fullName}</span>
                          </span>
                        ))}
                        {!isExpanded && remainingCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => setExpandedLineSlug(line.categorySlug)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer px-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>افزودن</span>
                          </button>
                        ) : null}
                      </div>
                    ) : !isExpanded ? (
                      <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                        بدون متخصص
                      </p>
                    ) : null}

                    {isExpanded ? (
                      <div className="mt-2.5 pt-2.5 border-t border-[#E2E8F0] space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {assignableSpecialists.map((sp) => {
                            const assigned = isSpecialistAssignedToLine(
                              sp,
                              line.categorySlug,
                              line.label
                            );
                            return (
                              <button
                                key={sp.key}
                                type="button"
                                aria-pressed={assigned}
                                onClick={() => {
                                  if (sp.kind === 'INTERNAL' && sp.internalRef) {
                                    onToggleInternalSpecialistLine(
                                      sp.internalRef,
                                      line.categorySlug,
                                      line.label
                                    );
                                  } else if (
                                    sp.kind === 'AFFILIATED' &&
                                    sp.affiliationRef
                                  ) {
                                    onToggleAffiliatedSpecialistLine(
                                      sp.affiliationRef,
                                      line.categorySlug
                                    );
                                  }
                                }}
                                className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                  assigned
                                    ? 'bg-[#0057FF] text-white border-[#0057FF]'
                                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                                }`}
                              >
                                <Check
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    assigned ? 'opacity-100' : 'opacity-25'
                                  }`}
                                />
                                <span>{sp.fullName}</span>
                                {sp.kind === 'AFFILIATED' ? (
                                  <Sparkles className="w-3 h-3 shrink-0 opacity-80" />
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                        {onOpenAddStaffForLine ? (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAddStaffForLine(line.categorySlug, line.label)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>افزودن متخصص جدید برای این لاین</span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {/* افزودن سریع لاین جدید دستی مستقیم */}
          {onAddCustomLineToBusiness ? (
            <div className="pt-2.5 border-t border-[#F1F5F9] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={newLineInput}
                onChange={(e) => setNewLineInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddLine();
                  }
                }}
                placeholder="نام لاین جدید (مثلاً: بافت مو، اسکراب اسکالپ...)"
                className="flex-1 min-w-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#061138] placeholder:text-[#94A3B8] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddLine}
                disabled={newLineInput.trim().length < 2}
                className="shrink-0 whitespace-nowrap border-[#CBD5E1] text-[#0057FF] hover:border-[#0057FF]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن لاین</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
