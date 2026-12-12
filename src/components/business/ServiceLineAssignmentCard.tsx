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
  isCustomServiceLineSlug,
  resolveInternalSpecialistMatchedLineSlugs,
} from '../../utils/clinicAffiliationLogic';
import { toPersianDigits } from '../../utils/formatters';
import { Card } from '../ui/Card';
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
        sp.businessId === business.id &&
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
  }, [affiliations, allBusinesses, business.id, internalSpecialists]);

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
    <Card
      className="border-[#E2E8F0] bg-white space-y-3"
      data-testid="service-line-assignment-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setIsCardExpanded((prev) => !prev)}
          aria-expanded={isCardExpanded}
          className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer group flex-1"
        >
          <span className="w-8 h-8 rounded-xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-xs sm:text-sm font-black text-[#061138] group-hover:text-[#0057FF] transition-colors">
                تخصیص لاین‌های خدماتی به متخصصان
              </h2>
              {unassignedCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black tabular-nums">
                  {toPersianDigits(unassignedCount)} لاین بدون متخصص
                </span>
              ) : null}
            </div>
            <p className="text-[11px] text-[#64748B] truncate mt-0.5">
              {toPersianDigits(lineOptions.length)} لاین ·{' '}
              {toPersianDigits(assignableSpecialists.length)} متخصص فعال
              {!isCardExpanded ? ' — برای مشاهده یا تغییر کلیک کنید' : ''}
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[11px] font-extrabold text-[#334155] cursor-pointer transition-colors"
          >
            <span>{isCardExpanded ? 'جمع کردن' : 'مشاهده و تنظیم'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                isCardExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {isCardExpanded ? (
        <>
          {assignableSpecialists.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs font-bold text-amber-950 leading-relaxed">
              هنوز هیچ متخصصی برای این مجموعه ثبت یا متصل نشده است. ابتدا در بخش «تیم و متخصصان» حداقل یک متخصص اضافه یا دعوت کنید تا لاین‌ها به او اختصاص یابد.
            </p>
          </div>
          <Link to="/app/staff">
            <Button variant="primary" size="sm">
              <Users className="w-3.5 h-3.5" />
              <span>افزودن یا دعوت متخصص</span>
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {unassignedCount > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                {toPersianDigits(unassignedCount)} لاین هنوز متخصص اختصاصی ندارد؛ با کلیک روی هر لاین، متخصصان آن را انتخاب کنید.
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {lineOptions.map((line) => {
              const assignedList = assignableSpecialists.filter((sp) =>
                isSpecialistAssignedToLine(sp, line.categorySlug, line.label)
              );
              const isExpanded = expandedLineSlug === line.categorySlug;

              return (
                <div
                  key={line.categorySlug}
                  className={`rounded-2xl border p-3 transition-all ${
                    isExpanded
                      ? 'border-[#0057FF] bg-[#F8FAFF] shadow-2xs'
                      : assignedList.length === 0
                        ? 'border-amber-200 bg-amber-50/30'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-black text-[#061138] truncate">
                        {line.label}
                      </span>
                      {line.isCustom ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-800 text-[10px] font-extrabold shrink-0">
                          دلخواه
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLineSlug((prev) =>
                          prev === line.categorySlug ? null : line.categorySlug
                        )
                      }
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        isExpanded
                          ? 'bg-[#061138] text-white'
                          : 'bg-white border border-[#CBD5E1] text-[#0057FF] hover:border-[#0057FF]'
                      }`}
                    >
                      {isExpanded
                        ? 'بستن'
                        : assignedList.length > 0
                          ? `تغییر (${toPersianDigits(assignedList.length)})`
                          : '+ تخصیص متخصص'}
                    </button>
                  </div>

                  {/* نمایش متخصصان اختصاص‌یافته به این لاین */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {assignedList.length > 0 ? (
                      assignedList.map((sp) => (
                        <span
                          key={sp.key}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                            sp.kind === 'AFFILIATED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-white text-[#061138] border-[#CBD5E1]'
                          }`}
                        >
                          <UserCheck className="w-3 h-3 shrink-0" />
                          <span>{sp.fullName}</span>
                          {sp.kind === 'AFFILIATED' ? (
                            <span className="text-[9px] font-black text-emerald-700">
                              (مستقل)
                            </span>
                          ) : null}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] font-bold text-amber-700">
                        بدون متخصص اختصاصی (قابل انتخاب توسط همه پرسنل)
                      </span>
                    )}
                  </div>

                  {/* لیست تعاملی انتخاب ۱-کلیکی متخصصان برای همین لاین */}
                  {isExpanded ? (
                    <div className="mt-3 pt-2.5 border-t border-[#CBD5E1]/70 space-y-1.5">
                      <p className="text-[10px] font-extrabold text-[#475569]">
                        روی نام هر متخصص کلیک کنید تا به لاین «{line.label}» اضافه یا از آن حذف شود:
                      </p>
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
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                                assigned
                                  ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-2xs'
                                  : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                              }`}
                            >
                              {assigned ? (
                                <Check className="w-3 h-3 shrink-0" />
                              ) : (
                                <Plus className="w-3 h-3 shrink-0" />
                              )}
                              <span>{sp.fullName}</span>
                              {sp.kind === 'AFFILIATED' ? (
                                <Sparkles className="w-3 h-3 shrink-0 opacity-80" />
                              ) : null}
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
        </div>
      )}

      {/* افزودن سریع لاین جدید دستی مستقیم از پیشخوان */}
      {onAddCustomLineToBusiness ? (
        <div className="pt-2.5 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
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
            placeholder="افزودن لاین جدید دلخواه (مثلاً: بافت مو، اسکراب اسکالپ، تتو بدن...)"
            className="flex-1 min-w-0 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddLine}
            disabled={newLineInput.trim().length < 2}
            className="shrink-0 whitespace-nowrap border-[#0057FF]/40 text-[#0057FF]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>افزودن لاین جدید</span>
          </Button>
        </div>
      ) : null}
        </>
      ) : null}
    </Card>
  );
};
