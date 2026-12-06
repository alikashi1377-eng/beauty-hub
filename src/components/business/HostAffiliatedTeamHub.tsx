import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Unlink,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  AffiliationSettlementMode,
  BusinessItem,
  BusinessSpecialistAffiliation,
} from '../../types';
import { Modal } from '../ui/Modal';
import {
  computeAutoFilledInviteFields,
  findRegisteredSpecialistByPhone,
  searchRegisteredSpecialists,
  type SpecialistLookupCandidate,
} from '../../utils/staffScheduleLogic';
import { realApiClient } from '../../services/apiClient';
import {
  ALL_SERVICE_LINE_OPTIONS,
  buildAffiliationInviteShareMessage,
  computeHostAffiliatedTeamMetrics,
  getBusinessAllCategorySlugs,
  getServiceLineLabel,
} from '../../utils/clinicAffiliationLogic';
import {
  formatPriceToman,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';

interface HostAffiliatedTeamHubProps {
  hostBusiness: BusinessItem;
  onSwitchToInternalAdd?: (prefillName?: string) => void;
  isInviteModalOpen?: boolean;
  onOpenInviteModal?: () => void;
  onCloseInviteModal?: () => void;
}

export const HostAffiliatedTeamHub: React.FC<HostAffiliatedTeamHubProps> = ({
  hostBusiness,
  onSwitchToInternalAdd,
  isInviteModalOpen,
  onOpenInviteModal,
  onCloseInviteModal,
}) => {
  const {
    dataMode,
    affiliations,
    appointments,
    businesses,
    services,
    inviteSpecialistByHost,
    respondToAffiliation,
    updateAffiliationSettings,
    showToast,
  } = usePrototypeData();

  const [internalInviteOpen, setInternalInviteOpen] = useState(false);
  const inviteModalOpen =
    isInviteModalOpen !== undefined ? isInviteModalOpen : internalInviteOpen;
  const openInviteModal = () => {
    if (onOpenInviteModal) onOpenInviteModal();
    else setInternalInviteOpen(true);
  };
  const closeInviteModal = () => {
    if (onCloseInviteModal) onCloseInviteModal();
    else setInternalInviteOpen(false);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCandidate, setSelectedCandidate] =
    useState<SpecialistLookupCandidate | null>(null);
  const [remoteLookupResults, setRemoteLookupResults] = useState<
    SpecialistLookupCandidate[]
  >([]);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRoleTitle, setInviteRoleTitle] = useState('');
  const [inviteSettlementMode, setInviteSettlementMode] =
    useState<AffiliationSettlementMode>('INDEPENDENT_PAYOUT');
  const [inviteCommissionPercent, setInviteCommissionPercent] = useState('30');
  const hostLineSlugs = useMemo(
    () => getBusinessAllCategorySlugs(hostBusiness),
    [hostBusiness]
  );
  const [inviteLines, setInviteLines] = useState<string[]>(hostLineSlugs);
  const [isInviting, setIsInviting] = useState(false);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const lastAutoFilledBizIdRef = useRef<string | null>(null);

  const servicesCountByBusinessId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of services) {
      map[s.businessId] = (map[s.businessId] || 0) + 1;
    }
    return map;
  }, [services]);

  const normalizedInvitePhone = useMemo(
    () => toEnglishDigitsClient(invitePhone).replace(/\D/g, ''),
    [invitePhone]
  );

  // جست‌وجوی محلی سریع بر اساس نام (مثلاً «سارا») یا شماره موبایل
  const effectiveLookupTerm = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length >= 2) return q;
    if (/^09\d{9}$/.test(normalizedInvitePhone)) return normalizedInvitePhone;
    return '';
  }, [searchQuery, normalizedInvitePhone]);

  const localLookupResults = useMemo(() => {
    if (!effectiveLookupTerm) return [];
    return searchRegisteredSpecialists(businesses, effectiveLookupTerm, {
      excludeBusinessId: hostBusiness.id,
      servicesCountByBusinessId,
    });
  }, [
    businesses,
    effectiveLookupTerm,
    hostBusiness.id,
    servicesCountByBusinessId,
  ]);

  // جست‌وجوی زنده در سرور (PostgreSQL) در حالت واقعی برای شناسایی دقیق شماره‌ها و نام‌های ثبت‌شده
  useEffect(() => {
    if (!inviteModalOpen || dataMode !== 'real') {
      setRemoteLookupResults([]);
      setIsSearchingRemote(false);
      return;
    }
    if (effectiveLookupTerm.length < 2) {
      setRemoteLookupResults([]);
      setIsSearchingRemote(false);
      return;
    }
    let cancelled = false;
    setIsSearchingRemote(true);
    const timer = window.setTimeout(() => {
      void realApiClient
        .lookupSpecialists(effectiveLookupTerm, hostBusiness.id)
        .then((res) => {
          if (cancelled) return;
          setRemoteLookupResults(Array.isArray(res.items) ? res.items : []);
        })
        .catch(() => {
          if (!cancelled) setRemoteLookupResults([]);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingRemote(false);
        });
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inviteModalOpen, dataMode, effectiveLookupTerm, hostBusiness.id]);

  // ادغام هوشمند نتایج سرور و کلاینت بدون تکرار
  const combinedLookupSuggestions = useMemo(() => {
    const map = new Map<string, SpecialistLookupCandidate>();
    for (const item of remoteLookupResults) {
      map.set(item.businessId, item);
    }
    for (const item of localLookupResults) {
      if (!map.has(item.businessId)) {
        map.set(item.businessId, item);
      }
    }
    return Array.from(map.values()).slice(0, 8);
  }, [remoteLookupResults, localLookupResults]);

  const applySelectedCandidate = (candidate: SpecialistLookupCandidate) => {
    setSelectedCandidate(candidate);
    setInviteName(candidate.displayName);
    setInviteRoleTitle(candidate.roleTitle);
    if (candidate.matchedPhone && /^09\d{9}$/.test(candidate.matchedPhone)) {
      setInvitePhone(candidate.matchedPhone);
    }
    const overlapping = hostLineSlugs.filter((slug) =>
      candidate.categorySlugs.includes(slug)
    );
    setInviteLines(overlapping.length > 0 ? overlapping : hostLineSlugs);
    lastAutoFilledBizIdRef.current = candidate.businessId;
  };

  const clearSelectedCandidate = () => {
    setSelectedCandidate(null);
    lastAutoFilledBizIdRef.current = null;
  };

  const matchedRegisteredSpecialist = useMemo(
    () =>
      findRegisteredSpecialistByPhone(
        businesses,
        normalizedInvitePhone,
        hostBusiness.id
      ),
    [businesses, normalizedInvitePhone, hostBusiness.id]
  );

  // تطبیق خودکار هنگام وارد کردن شماره ۱۱ رقمی (از کلاینت یا سرور)
  useEffect(() => {
    if (!/^09\d{9}$/.test(normalizedInvitePhone)) return;
    const remoteExact = combinedLookupSuggestions.find(
      (c) => c.matchedPhone === normalizedInvitePhone
    );
    if (remoteExact) {
      if (lastAutoFilledBizIdRef.current !== remoteExact.businessId) {
        applySelectedCandidate(remoteExact);
      }
      return;
    }
    if (matchedRegisteredSpecialist) {
      if (lastAutoFilledBizIdRef.current !== matchedRegisteredSpecialist.id) {
        const auto = computeAutoFilledInviteFields(
          matchedRegisteredSpecialist,
          hostLineSlugs
        );
        setSelectedCandidate({
          businessId: matchedRegisteredSpecialist.id,
          slug: matchedRegisteredSpecialist.slug,
          displayName: auto.name,
          businessName: matchedRegisteredSpecialist.name,
          roleTitle: auto.roleTitle || 'متخصص زیبایی',
          city: matchedRegisteredSpecialist.city,
          avatarUrl: matchedRegisteredSpecialist.avatarUrl,
          maskedPhone: toPersianDigits(
            `${normalizedInvitePhone.slice(0, 4)}***${normalizedInvitePhone.slice(7)}`
          ),
          matchedPhone: normalizedInvitePhone,
          isIndependentProfile:
            matchedRegisteredSpecialist.type === 'INDEPENDENT_SPECIALIST',
          categorySlugs: auto.allowedCategorySlugs,
          servicesCount:
            servicesCountByBusinessId[matchedRegisteredSpecialist.id] || 0,
        });
        setInviteName(auto.name);
        setInviteRoleTitle(auto.roleTitle);
        setInviteLines(auto.allowedCategorySlugs);
        lastAutoFilledBizIdRef.current = matchedRegisteredSpecialist.id;
      }
      return;
    }
    if (
      selectedCandidate &&
      selectedCandidate.matchedPhone &&
      selectedCandidate.matchedPhone !== normalizedInvitePhone
    ) {
      setSelectedCandidate(null);
      lastAutoFilledBizIdRef.current = null;
    }
  }, [
    normalizedInvitePhone,
    combinedLookupSuggestions,
    matchedRegisteredSpecialist,
    hostLineSlugs,
    servicesCountByBusinessId,
    selectedCandidate,
  ]);

  const handleCopyInviteLink = async (inv: BusinessSpecialistAffiliation) => {
    const { messageText } = buildAffiliationInviteShareMessage({
      hostBusinessName: hostBusiness.name,
      hostBusinessSlug: hostBusiness.slug,
      specialistName: inv.specialistName,
      settlementMode: inv.settlementMode,
      commissionPercent: inv.commissionPercent,
      origin:
        typeof window !== 'undefined' ? window.location.origin : undefined,
    });
    try {
      await navigator.clipboard.writeText(messageText);
      setCopiedInviteId(inv.id);
      showToast(
        'متن و لینک دعوت‌نامه کپی شد؛ می‌توانید مستقیم در واتساپ یا پیامک ارسال کنید.',
        'success'
      );
      window.setTimeout(() => setCopiedInviteId(null), 2500);
    } catch {
      showToast('امکان کپی خودکار نبود؛ لینک از نوار آدرس قابل اشتراک است.', 'info');
    }
  };

  const [editingAffId, setEditingAffId] = useState<string | null>(null);
  const [editSettlementMode, setEditSettlementMode] =
    useState<AffiliationSettlementMode>('INDEPENDENT_PAYOUT');
  const [editCommissionPercent, setEditCommissionPercent] = useState('30');

  const hostAffiliations = useMemo(
    () =>
      affiliations.filter(
        (a) =>
          a.hostBusinessId === hostBusiness.id &&
          a.status !== 'DECLINED'
      ),
    [affiliations, hostBusiness.id]
  );

  const incomingRequests = useMemo(
    () => hostAffiliations.filter((a) => a.status === 'REQUESTED_BY_SPECIALIST'),
    [hostAffiliations]
  );
  const outgoingInvites = useMemo(
    () => hostAffiliations.filter((a) => a.status === 'INVITED_BY_HOST'),
    [hostAffiliations]
  );
  const activeOrPausedAffiliations = useMemo(
    () =>
      hostAffiliations.filter(
        (a) => a.status === 'ACTIVE' || a.status === 'PAUSED'
      ),
    [hostAffiliations]
  );

  const teamMetrics = useMemo(
    () =>
      computeHostAffiliatedTeamMetrics({
        hostBusinessId: hostBusiness.id,
        affiliations,
        allBusinesses: businesses,
        appointments,
      }),
    [hostBusiness.id, affiliations, businesses, appointments]
  );

  const metricsByAffId = useMemo(() => {
    const map = new Map<string, (typeof teamMetrics.rows)[number]>();
    for (const row of teamMetrics.rows) {
      map.set(row.affiliation.id, row);
    }
    return map;
  }, [teamMetrics.rows]);

  const toggleInviteLine = (slug: string) => {
    setInviteLines((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectivePhone =
      normalizedInvitePhone || selectedCandidate?.matchedPhone || '';
    if (!selectedCandidate && !/^09\d{9}$/.test(effectivePhone)) {
      showToast(
        'متخصص را از جست‌وجوی نام انتخاب کنید یا شماره موبایل ۱۱ رقمی معتبر وارد نمایید.',
        'warning'
      );
      return;
    }
    setIsInviting(true);
    try {
      const created = await inviteSpecialistByHost({
        hostBusinessId: hostBusiness.id,
        specialistBusinessId: selectedCandidate?.businessId,
        specialistPhone: effectivePhone,
        specialistName:
          inviteName.trim() || selectedCandidate?.displayName || 'متخصص همکار',
        specialistRoleTitle:
          inviteRoleTitle.trim() || selectedCandidate?.roleTitle || undefined,
        settlementMode: inviteSettlementMode,
        commissionPercent:
          inviteSettlementMode === 'HOST_SALON_PAYOUT'
            ? Math.max(0, Math.min(100, Number(inviteCommissionPercent) || 0))
            : 0,
        allowedCategorySlugs:
          inviteLines.length > 0 ? inviteLines : hostLineSlugs,
      });
      if (created) {
        setSearchQuery('');
        setSelectedCandidate(null);
        setRemoteLookupResults([]);
        setInviteName('');
        setInvitePhone('');
        setInviteRoleTitle('');
        lastAutoFilledBizIdRef.current = null;
        closeInviteModal();
      }
    } finally {
      setIsInviting(false);
    }
  };

  const startEditingAffiliation = (aff: BusinessSpecialistAffiliation) => {
    setEditingAffId(aff.id);
    setEditSettlementMode(aff.settlementMode);
    setEditCommissionPercent(String(aff.commissionPercent || 30));
  };

  const handleSaveEdit = async (affId: string) => {
    await updateAffiliationSettings({
      affiliationId: affId,
      actorBusinessId: hostBusiness.id,
      patch: {
        settlementMode: editSettlementMode,
        commissionPercent:
          editSettlementMode === 'HOST_SALON_PAYOUT'
            ? Math.max(0, Math.min(100, Number(editCommissionPercent) || 0))
            : 0,
      },
    });
    setEditingAffId(null);
  };

  const availableLineChoices = ALL_SERVICE_LINE_OPTIONS.filter(
    (opt) =>
      hostLineSlugs.length === 0 || hostLineSlugs.includes(opt.categorySlug)
  );
  const lineOptionsToRender =
    availableLineChoices.length > 0
      ? availableLineChoices
      : ALL_SERVICE_LINE_OPTIONS;

  return (
    <div className="space-y-5">
      {/* نوار شاخص‌های کلیدی تیم متخصصان متصل */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-bold text-slate-500">
            متخصصان متصل فعال
          </p>
          <p className="text-xl font-black text-[#061138] tabular-nums mt-1">
            {toPersianDigits(teamMetrics.activeSpecialistsCount)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-bold text-slate-500">
            درخواست‌های عضویت جدید
          </p>
          <p className="text-xl font-black text-[#0057FF] tabular-nums mt-1">
            {toPersianDigits(incomingRequests.length)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-bold text-slate-500">
            کل نوبت‌های ثبت‌شده تیم
          </p>
          <p className="text-xl font-black text-[#061138] tabular-nums mt-1">
            {toPersianDigits(teamMetrics.totalTeamBookingsCount)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-bold text-slate-500">
            بیعانه‌های مسیر حساب مجموعه
          </p>
          <p className="text-base font-black text-emerald-700 tabular-nums mt-1">
            {formatPriceToman(teamMetrics.totalHostSettledDepositsToman)}
          </p>
        </div>
      </div>

      {/* توضیح کوتاه مرز مدیریت */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 leading-6">
        <strong className="font-extrabold text-[#061138]">
          مدیریت مستقل متخصصان همکار:
        </strong>{' '}
        متخصصان متصل در صفحه مجموعه شما نمایش داده می‌شوند، اما پیام‌ها، تایید نوبت‌ها و تقویم شخصی آن‌ها مستقیماً در پنل خودشان مدیریت می‌شود و صندوق پیام شما را شلوغ نمی‌کند.
      </div>

      {/* درخواست‌های عضویت ورودی از سمت متخصصان */}
      {incomingRequests.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#061138] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#0057FF]" />
              <span>
                درخواست‌های عضویت در انتظار تایید ({toPersianDigits(incomingRequests.length)})
              </span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-extrabold text-[#061138] truncate">
                    {req.specialistName}
                    {req.roleTitle ? (
                      <span className="text-xs font-semibold text-slate-500 mr-2">
                        · {req.roleTitle}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    موبایل: {toPersianDigits(req.specialistPhone)} · تسویه پیشنهادی:{' '}
                    {req.settlementMode === 'HOST_SALON_PAYOUT'
                      ? `حساب مجموعه (${toPersianDigits(req.commissionPercent)}٪)`
                      : 'مستقل به حساب متخصص'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void respondToAffiliation({
                        affiliationId: req.id,
                        actorBusinessId: hostBusiness.id,
                        action: 'ACCEPT',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تایید عضویت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void respondToAffiliation({
                        affiliationId: req.id,
                        actorBusinessId: hostBusiness.id,
                        action: 'DECLINE',
                      })
                    }
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>رد</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* مودال دعوت متخصص مستقل (جست‌وجوی نام + شماره موبایل) */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={closeInviteModal}
        title="دعوت متخصص مستقل با نام یا شماره موبایل"
        size="lg"
      >
        <form
          onSubmit={handleInviteSubmit}
          data-testid="invite-specialist-modal-form"
          className="space-y-4"
        >
          <p className="text-xs text-slate-500 leading-relaxed">
            نام متخصص (مثلاً «سارا») یا شماره موبایل او را وارد کنید تا متخصصان ثبت‌نام‌شده در تایم‌تو پیشنهاد شوند. اگر هنوز عضو نیست، شماره موبایلش را بزنید تا پیامک دعوت‌نامه برایش ارسال شود.
          </p>

          {/* جست‌وجوی هوشمند بر اساس نام یا شماره موبایل */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              جست‌وجوی متخصصان عضو تایم‌تو (بر اساس نام یا شماره موبایل)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  const digits = toEnglishDigitsClient(val).replace(/\D/g, '');
                  if (/^09\d{0,9}$/.test(digits) && digits.length >= 4) {
                    setInvitePhone(digits);
                  }
                }}
                placeholder="مثلاً سارا، دکتر راد یا 09123456789..."
                data-testid="invite-specialist-search-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-9 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
              {isSearchingRemote ? (
                <Loader2 className="w-4 h-4 text-[#0057FF] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
              ) : searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRemoteLookupResults([]);
                  }}
                  aria-label="پاک کردن جست‌وجو"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>

            {searchQuery.trim().length >= 2 && !selectedCandidate ? (
              <div
                data-testid="invite-specialist-suggestions-list"
                className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 max-h-56 overflow-y-auto shadow-sm"
              >
                {combinedLookupSuggestions.length > 0 ? (
                  combinedLookupSuggestions.map((cand) => (
                    <button
                      key={cand.businessId}
                      type="button"
                      data-testid={`specialist-suggestion-${cand.businessId}`}
                      onClick={() => {
                        applySelectedCandidate(cand);
                        setSearchQuery(cand.displayName);
                      }}
                      className="w-full px-3.5 py-2.5 text-right hover:bg-[#EFF6FF]/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {cand.avatarUrl ? (
                          <img
                            src={cand.avatarUrl}
                            alt={cand.displayName}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#0057FF] font-black text-xs flex items-center justify-center shrink-0">
                            {cand.displayName.slice(0, 1) || 'م'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-[#061138] truncate">
                              {cand.displayName}
                            </span>
                            {cand.isIndependentProfile ? (
                              <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                                متخصص مستقل
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded-md">
                                پروفایل ثبت‌شده
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                            {cand.roleTitle} · {cand.city}
                            {cand.maskedPhone ? (
                              <>
                                {' · '}
                                <span dir="ltr" className="inline-block">
                                  {cand.maskedPhone}
                                </span>
                              </>
                            ) : null}
                            {cand.servicesCount > 0
                              ? ` · ${toPersianDigits(cand.servicesCount)} خدمت`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-extrabold text-[#0057FF] shrink-0">
                        انتخاب ←
                      </span>
                    </button>
                  ))
                ) : !isSearchingRemote ? (
                  <div className="px-3.5 py-3 text-[11px] text-slate-500">
                    متخصصی با این نام یا شماره در سیستم پیدا نشد. می‌توانید شماره موبایلش را پایین وارد کنید تا پیامک دعوت‌نامه برایش ارسال شود.
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {selectedCandidate ? (
            <div
              data-testid="matched-specialist-preview-card"
              className="rounded-xl border border-emerald-200 bg-emerald-50/75 p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {selectedCandidate.avatarUrl ? (
                  <img
                    src={selectedCandidate.avatarUrl}
                    alt={selectedCandidate.displayName}
                    className="w-10 h-10 rounded-full object-cover border border-emerald-200 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                    {selectedCandidate.displayName.slice(0, 1) || 'م'}
                  </div>
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-emerald-950 font-black">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {selectedCandidate.displayName}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-emerald-800 tabular-nums">
                    عضو تایم‌تو شناسایی شد · {selectedCandidate.city}
                    {selectedCandidate.maskedPhone ? (
                      <>
                        {' · '}
                        <span dir="ltr" className="inline-block">
                          {selectedCandidate.maskedPhone}
                        </span>
                      </>
                    ) : null}
                    {selectedCandidate.servicesCount > 0
                      ? ` · ${toPersianDigits(selectedCandidate.servicesCount)} خدمت فعال`
                      : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-[11px] font-extrabold">
                  ارسال مستقیم به پنل و پیامک
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearSelectedCandidate();
                    setSearchQuery('');
                  }}
                  className="p-1.5 rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                  title="تغییر متخصص انتخاب‌شده"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                شماره موبایل متخصص{' '}
                {selectedCandidate && !normalizedInvitePhone ? (
                  <span className="text-[10px] font-semibold text-emerald-700">
                    (خودکار از پروفایل)
                  </span>
                ) : null}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={invitePhone}
                onChange={(e) => {
                  setInvitePhone(e.target.value);
                  if (selectedCandidate) {
                    const digits = toEnglishDigitsClient(e.target.value).replace(
                      /\D/g,
                      ''
                    );
                    if (
                      selectedCandidate.matchedPhone &&
                      digits !== selectedCandidate.matchedPhone
                    ) {
                      clearSelectedCandidate();
                    }
                  }
                }}
                placeholder={
                  selectedCandidate?.maskedPhone || '09123456789'
                }
                data-testid="invite-specialist-phone-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] text-left focus:border-[#0057FF] focus:bg-white focus:outline-none tabular-nums"
                required={!selectedCandidate}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نام متخصص
              </label>
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="مثلاً دکتر سارا راد"
                data-testid="invite-specialist-name-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                سمت یا عنوان تخصصی (اختیاری)
              </label>
              <input
                type="text"
                value={inviteRoleTitle}
                onChange={(e) => setInviteRoleTitle(e.target.value)}
                placeholder="مثلاً متخصص تزریقات و پوست"
                data-testid="invite-specialist-role-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/^09\d{9}$/.test(normalizedInvitePhone) &&
          !selectedCandidate &&
          !isSearchingRemote ? (
            <div
              data-testid="unregistered-specialist-guidance"
              className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 sm:p-4 space-y-3 text-right"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-xs font-black text-amber-950">
                    این شماره هنوز در تایم‌تو ثبت‌نام نکرده است
                  </p>
                  <p className="text-[11px] sm:text-xs font-medium text-amber-900/90 leading-relaxed">
                    پس از ارسال دعوت، پیامک رسمی دعوت‌نامه همکاری برای این شماره ارسال و لینک اختصاصی ساخته می‌شود؛ به محض ثبت‌نام و تایید توسط متخصص، در ویترین مجموعه شما فعال خواهد شد.
                  </p>
                </div>
              </div>
              {onSwitchToInternalAdd ? (
                <div className="pt-2.5 border-t border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <span className="text-[11px] font-bold text-amber-900">
                    می‌خواهید همین الان بدون نیاز به ثبت‌نامش قابل رزرو باشد؟
                  </span>
                  <button
                    type="button"
                    data-testid="switch-to-internal-staff-btn"
                    onClick={() => {
                      closeInviteModal();
                      onSwitchToInternalAdd(inviteName.trim() || undefined);
                    }}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-extrabold hover:bg-amber-100/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    افزودن به‌عنوان پرسنل داخلی ←
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                مدل تسویه بیعانه برای این متخصص
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInviteSettlementMode('INDEPENDENT_PAYOUT')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold text-right transition cursor-pointer ${
                    inviteSettlementMode === 'INDEPENDENT_PAYOUT'
                      ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  حساب مستقل متخصص
                </button>
                <button
                  type="button"
                  onClick={() => setInviteSettlementMode('HOST_SALON_PAYOUT')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold text-right transition cursor-pointer ${
                    inviteSettlementMode === 'HOST_SALON_PAYOUT'
                      ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  حساب مجموعه (درصدی)
                </button>
              </div>
              {inviteSettlementMode === 'HOST_SALON_PAYOUT' ? (
                <div className="flex items-center gap-2 pt-1">
                  <label className="text-xs font-bold text-slate-600 whitespace-nowrap">
                    سهم مجموعه (درصد):
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={inviteCommissionPercent}
                    onChange={(e) => setInviteCommissionPercent(e.target.value)}
                    className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none"
                  />
                  <span className="text-xs text-slate-500">درصد از کل خدمت</span>
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                لاین‌های مجاز در این مجموعه
              </label>
              <div className="flex flex-wrap gap-1.5">
                {lineOptionsToRender.map((opt) => {
                  const active = inviteLines.includes(opt.categorySlug);
                  return (
                    <button
                      key={opt.categorySlug}
                      type="button"
                      onClick={() => toggleInviteLine(opt.categorySlug)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={closeInviteModal}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isInviting}
              className="px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>ارسال دعوت‌نامه همکاری</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* فهرست متخصصان متصل (فعال و متوقف‌شده) + گزارش عملکرد فقط-خواندنی */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#061138] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0057FF]" />
            <span>
              تیم متخصصان متصل ({toPersianDigits(activeOrPausedAffiliations.length)})
            </span>
          </h3>
          <div className="flex items-center gap-2">
            {outgoingInvites.length > 0 ? (
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                {toPersianDigits(outgoingInvites.length)} دعوت در انتظار پذیرش
              </span>
            ) : null}
            <button
              type="button"
              onClick={openInviteModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>دعوت متخصص</span>
            </button>
          </div>
        </div>

        {activeOrPausedAffiliations.length === 0 && outgoingInvites.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-slate-500">
              هنوز متخصص مستقلی به این مجموعه متصل نشده است. با دکمه زیر یا آیکون کنار «متخصصان مستقل» دعوت‌نامه بفرستید.
            </p>
            <button
              type="button"
              onClick={openInviteModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>دعوت اولین متخصص مستقل</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeOrPausedAffiliations.map((aff) => {
              const linkedBiz = aff.specialistBusinessId
                ? businesses.find((b) => b.id === aff.specialistBusinessId)
                : undefined;
              const rowMetrics = metricsByAffId.get(aff.id);
              const isEditing = editingAffId === aff.id;
              return (
                <div key={aff.id} className="p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#061138]">
                          {linkedBiz?.ownerName || aff.specialistName}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-bold text-[#0057FF]">
                          {aff.roleTitle ||
                            linkedBiz?.typeLabel ||
                            'متخصص همکار'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`text-xs font-extrabold ${
                            aff.status === 'ACTIVE'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {aff.status === 'ACTIVE' ? 'فعال' : 'توقف موقت'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 tabular-nums">
                        تسویه:{' '}
                        <strong className="text-[#061138]">
                          {aff.settlementMode === 'HOST_SALON_PAYOUT'
                            ? `حساب مجموعه (${toPersianDigits(aff.commissionPercent)}٪ سهم مجموعه)`
                            : 'مستقل به حساب متخصص'}
                        </strong>
                        {aff.allowedCategorySlugs.length > 0 ? (
                          <>
                            {' · '}لاین‌ها:{' '}
                            {aff.allowedCategorySlugs
                              .map((s) => getServiceLineLabel(s))
                              .join('، ')}
                          </>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-600 tabular-nums">
                        نوبت‌های انجام/ثبت‌شده از این مجموعه:{' '}
                        <strong>
                          {toPersianDigits(rowMetrics?.activeBookingsCount || 0)}
                        </strong>
                        {' · '}حجم کل خدمات:{' '}
                        <strong>
                          {formatPriceToman(
                            rowMetrics?.totalServiceVolumeToman || 0
                          )}
                        </strong>
                        {aff.settlementMode === 'HOST_SALON_PAYOUT' ? (
                          <>
                            {' · '}سهم برآوردی مجموعه:{' '}
                            <strong className="text-emerald-700">
                              {formatPriceToman(
                                rowMetrics?.estimatedHostCommissionToman || 0
                              )}
                            </strong>
                          </>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          isEditing
                            ? setEditingAffId(null)
                            : startEditingAffiliation(aff)
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#061138] cursor-pointer whitespace-nowrap"
                      >
                        {isEditing ? 'بستن ویرایش' : 'تنظیم تسویه'}
                      </button>
                      {aff.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() =>
                            void respondToAffiliation({
                              affiliationId: aff.id,
                              actorBusinessId: hostBusiness.id,
                              action: 'PAUSE',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-xs font-bold text-amber-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>توقف موقت</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void respondToAffiliation({
                              affiliationId: aff.id,
                              actorBusinessId: hostBusiness.id,
                              action: 'RESUME',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>فعال‌سازی مجدد</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void respondToAffiliation({
                            affiliationId: aff.id,
                            actorBusinessId: hostBusiness.id,
                            action: 'REMOVE',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-bold text-rose-600 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Unlink className="w-3.5 h-3.5" />
                        <span>قطع اتصال</span>
                      </button>
                    </div>
                  </div>

                  {aff.pendingSettlementProposal ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 font-bold tabular-nums">
                      پیشنهاد تغییر تسویه به{' '}
                      {aff.pendingSettlementProposal.settlementMode ===
                      'HOST_SALON_PAYOUT'
                        ? `حساب مجموعه (${toPersianDigits(aff.pendingSettlementProposal.commissionPercent)}٪)`
                        : 'حساب مستقل متخصص'}{' '}
                      ارسال شده و در انتظار تایید خود متخصص در پنل او است.
                    </div>
                  ) : null}

                  {isEditing ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditSettlementMode('INDEPENDENT_PAYOUT')
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                              editSettlementMode === 'INDEPENDENT_PAYOUT'
                                ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            مستقل به حساب متخصص
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditSettlementMode('HOST_SALON_PAYOUT')
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                              editSettlementMode === 'HOST_SALON_PAYOUT'
                                ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            حساب مجموعه (درصدی)
                          </button>
                          {editSettlementMode === 'HOST_SALON_PAYOUT' ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-600">
                                درصد مجموعه:
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={editCommissionPercent}
                                onChange={(e) =>
                                  setEditCommissionPercent(e.target.value)
                                }
                                className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-extrabold tabular-nums"
                              />
                            </div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(aff.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                        >
                          ثبت تنظیمات مالی
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        توجه: برای حفظ شفافیت، تغییر به تسویه حساب مجموعه یا افزایش درصد کمیسیون روی همکاری فعال تنها پس از تایید خود متخصص اعمال می‌شود.
                      </p>
                    </div>
                  ) : null}
                </div>
              );
            })}

            {outgoingInvites.map((inv) => {
              const { messageText } = buildAffiliationInviteShareMessage({
                hostBusinessName: hostBusiness.name,
                hostBusinessSlug: hostBusiness.slug,
                specialistName: inv.specialistName,
                settlementMode: inv.settlementMode,
                commissionPercent: inv.commissionPercent,
                origin:
                  typeof window !== 'undefined'
                    ? window.location.origin
                    : undefined,
              });
              const smsHref = `sms:${inv.specialistPhone}?body=${encodeURIComponent(
                messageText
              )}`;
              return (
                <div
                  key={inv.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-extrabold text-[#061138]">
                      {inv.specialistName} · در انتظار پذیرش دعوت توسط متخصص
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      شماره دعوت‌شده: {toPersianDigits(inv.specialistPhone)} ·{' '}
                      {inv.settlementMode === 'HOST_SALON_PAYOUT'
                        ? `حساب مجموعه (${toPersianDigits(inv.commissionPercent)}٪)`
                        : 'تسویه مستقل متخصص'}
                      {inv.inviteSmsDispatched
                        ? ' · پیامک دعوت ارسال شد'
                        : ' · آماده ارسال لینک دعوت'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyInviteLink(inv)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0057FF]/40 hover:text-[#0057FF] text-xs font-bold text-[#061138] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>
                        {copiedInviteId === inv.id
                          ? 'کپی شد'
                          : 'کپی متن و لینک دعوت'}
                      </span>
                    </button>
                    <a
                      href={smsHref}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0057FF]/40 hover:text-[#0057FF] text-xs font-bold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>پیامک مستقیم</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void respondToAffiliation({
                          affiliationId: inv.id,
                          actorBusinessId: hostBusiness.id,
                          action: 'REMOVE',
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-xs font-bold text-slate-600 cursor-pointer whitespace-nowrap"
                    >
                      لغو دعوت
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const HostTeamDashboardSummaryCard: React.FC<{
  hostBusiness: BusinessItem;
}> = ({ hostBusiness }) => {
  const { businesses, affiliations, appointments } = usePrototypeData();
  const hostMetrics = useMemo(
    () =>
      computeHostAffiliatedTeamMetrics({
        hostBusinessId: hostBusiness.id,
        affiliations,
        allBusinesses: businesses,
        appointments,
      }),
    [hostBusiness.id, affiliations, businesses, appointments]
  );
  const pendingJoinCount = useMemo(
    () =>
      affiliations.filter(
        (a) =>
          a.hostBusinessId === hostBusiness.id &&
          a.status === 'REQUESTED_BY_SPECIALIST'
      ).length,
    [affiliations, hostBusiness.id]
  );

  if (hostMetrics.activeSpecialistsCount === 0 && pendingJoinCount === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#061138]">
          <Building2 className="w-4 h-4 text-[#0057FF]" />
          <span>خلاصه عملکرد تیم متخصصان متصل (فقط-خواندنی)</span>
          {pendingJoinCount > 0 ? (
            <span className="text-[#0057FF] tabular-nums">
              · {toPersianDigits(pendingJoinCount)} درخواست جدید
            </span>
          ) : null}
        </div>
        <p className="text-xs text-slate-600 tabular-nums">
          {toPersianDigits(hostMetrics.activeSpecialistsCount)} متخصص فعال ·{' '}
          {toPersianDigits(hostMetrics.totalTeamBookingsCount)} نوبت · حجم کل{' '}
          {formatPriceToman(hostMetrics.totalTeamServiceVolumeToman)}
          {hostMetrics.totalHostSettledDepositsToman > 0
            ? ` · بیعانه سهم مجموعه ${formatPriceToman(hostMetrics.totalHostSettledDepositsToman)}`
            : ''}
        </p>
      </div>
      <Link
        to="/app/staff"
        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#EFF6FF] hover:text-[#0057FF] hover:border-[#0057FF]/30 text-xs font-extrabold text-[#061138] inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center transition-colors"
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>مدیریت تیم متصل</span>
      </Link>
    </div>
  );
};
