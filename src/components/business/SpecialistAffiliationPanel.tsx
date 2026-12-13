import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Check,
  Eye,
  EyeOff,
  Search,
  Send,
  Unlink,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { AffiliationSettlementMode, BusinessItem } from '../../types';
import { isHostCenterBusiness } from '../../utils/clinicAffiliationLogic';
import { toEnglishDigitsClient, toPersianDigits } from '../../utils/formatters';

interface SpecialistAffiliationPanelProps {
  specialistBusiness: BusinessItem;
}

export const SpecialistAffiliationPanel: React.FC<
  SpecialistAffiliationPanelProps
> = ({ specialistBusiness }) => {
  const {
    businesses,
    affiliations,
    requestJoinHostBusiness,
    respondToAffiliation,
    updateAffiliationSettings,
  } = usePrototypeData();

  const [hostSearchQuery, setHostSearchQuery] = useState('');
  const [selectedHostId, setSelectedHostId] = useState('');
  const [preferredSettlement, setPreferredSettlement] =
    useState<AffiliationSettlementMode>('INDEPENDENT_PAYOUT');
  const [proposedCommission, setProposedCommission] = useState('30');
  const [isSending, setIsSending] = useState(false);

  const cleanSpecPhone = toEnglishDigitsClient(
    String(specialistBusiness.ownerPhone || specialistBusiness.phoneDisplay || '')
  ).replace(/\D/g, '');

  const myAffiliations = useMemo(
    () =>
      affiliations.filter((a) => {
        if (a.status === 'DECLINED') return false;
        if (a.specialistBusinessId === specialistBusiness.id) return true;
        const aPhone = toEnglishDigitsClient(a.specialistPhone || '').replace(
          /\D/g,
          ''
        );
        return Boolean(cleanSpecPhone && aPhone === cleanSpecPhone);
      }),
    [affiliations, specialistBusiness.id, cleanSpecPhone]
  );

  const incomingInvites = useMemo(
    () => myAffiliations.filter((a) => a.status === 'INVITED_BY_HOST'),
    [myAffiliations]
  );
  const outgoingRequests = useMemo(
    () => myAffiliations.filter((a) => a.status === 'REQUESTED_BY_SPECIALIST'),
    [myAffiliations]
  );
  const activeAffiliations = useMemo(
    () =>
      myAffiliations.filter(
        (a) => a.status === 'ACTIVE' || a.status === 'PAUSED'
      ),
    [myAffiliations]
  );

  const hostCenters = useMemo(() => {
    const q = hostSearchQuery.trim().toLowerCase();
    return businesses.filter((b) => {
      if (b.isSampleShowcase || b.approvalStatus !== 'APPROVED') return false;
      if (!isHostCenterBusiness(b)) return false;
      if (b.id === specialistBusiness.id) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.neighborhood.toLowerCase().includes(q)
      );
    });
  }, [businesses, specialistBusiness.id, hostSearchQuery]);

  const handleRequestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHostId) return;
    setIsSending(true);
    try {
      const created = await requestJoinHostBusiness({
        specialistBusinessId: specialistBusiness.id,
        hostBusinessId: selectedHostId,
        settlementMode: preferredSettlement,
        commissionPercent:
          preferredSettlement === 'HOST_SALON_PAYOUT'
            ? Math.max(0, Math.min(100, Number(proposedCommission) || 0))
            : 0,
        showAffiliationPublicly: true,
      });
      if (created) {
        setSelectedHostId('');
        setHostSearchQuery('');
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-[#061138] flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#0057FF]" />
          <span>همکاری با سالن یا کلینیک زیبایی</span>
        </h3>
        <p className="text-xs text-slate-500 mt-1 leading-5">
          حتی در صورت اتصال به یک سالن یا کلینیک، پنل مدیریت، تقویم نوبت‌ها و پیام‌های شما کاملاً مستقل باقی می‌ماند. همچنین می‌توانید انتخاب کنید نام مجموعه در پروفایل عمومی شما نمایش داده شود یا خیر.
        </p>
      </div>

      {/* دعوت‌نامه‌های دریافتی از سالن‌ها و کلینیک‌ها */}
      {incomingInvites.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[#0057FF]">
            دعوت‌نامه‌های دریافتی ({toPersianDigits(incomingInvites.length)})
          </p>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
            {incomingInvites.map((inv) => {
              const hostBiz = businesses.find((b) => b.id === inv.hostBusinessId);
              return (
                <div
                  key={inv.id}
                  className="p-3.5 bg-[#F8FAFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-extrabold text-[#061138] truncate">
                      {hostBiz?.name || 'سالن / کلینیک زیبایی'}
                    </p>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {hostBiz ? `${hostBiz.city}، ${hostBiz.neighborhood} · ` : ''}
                      مدل تسویه:{' '}
                      {inv.settlementMode === 'HOST_SALON_PAYOUT'
                        ? `حساب مجموعه (${toPersianDigits(inv.commissionPercent)}٪)`
                        : 'تسویه مستقل به حساب شما'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void respondToAffiliation({
                          affiliationId: inv.id,
                          actorBusinessId: specialistBusiness.id,
                          action: 'ACCEPT',
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>پذیرش دعوت</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void respondToAffiliation({
                          affiliationId: inv.id,
                          actorBusinessId: specialistBusiness.id,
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
              );
            })}
          </div>
        </div>
      ) : null}

      {/* همکاری‌های فعال فعلی + کلید نمایش/مخفی در پروفایل عمومی */}
      {activeAffiliations.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-xs font-extrabold text-[#061138]">
            مجموعه‌های متصل به پروفایل شما
          </p>
          {activeAffiliations.map((aff) => {
            const hostBiz = businesses.find((b) => b.id === aff.hostBusinessId);
            return (
              <div
                key={aff.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#061138]">
                        {hostBiz?.name || 'مرکز زیبایی'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-extrabold ${
                          aff.status === 'ACTIVE'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {aff.status === 'ACTIVE' ? 'همکاری فعال' : 'توقف موقت'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      مدل بیعانه:{' '}
                      <strong className="text-[#061138]">
                        {aff.settlementMode === 'HOST_SALON_PAYOUT'
                          ? `واریز به حساب مجموعه (${toPersianDigits(aff.commissionPercent)}٪ سهم مجموعه)`
                          : 'واریز مستقیم به حساب خودتان'}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {hostBiz ? (
                      <Link
                        to={`/me/book/${hostBiz.slug}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:text-[#0057FF] text-xs font-bold text-[#061138] whitespace-nowrap"
                      >
                        مشاهده مجموعه
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        void respondToAffiliation({
                          affiliationId: aff.id,
                          actorBusinessId: specialistBusiness.id,
                          action: 'REMOVE',
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-bold text-rose-600 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>قطع همکاری</span>
                    </button>
                  </div>
                </div>

                {/* تایید یا رد پیشنهاد تغییر شرایط مالی از سمت مدیر مجموعه */}
                {aff.pendingSettlementProposal ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-extrabold text-amber-950">
                        درخواست مدیر مجموعه برای تغییر شرایط مالی
                      </p>
                      <p className="text-[11px] text-amber-900 tabular-nums">
                        پیشنهاد جدید:{' '}
                        <strong>
                          {aff.pendingSettlementProposal.settlementMode ===
                          'HOST_SALON_PAYOUT'
                            ? `واریز بیعانه به حساب مجموعه (${toPersianDigits(aff.pendingSettlementProposal.commissionPercent)}٪ سهم مجموعه)`
                            : 'واریز مستقیم به حساب خودتان'}
                        </strong>
                        {' — '}بدون تایید شما اعمال نمی‌شود.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void respondToAffiliation({
                            affiliationId: aff.id,
                            actorBusinessId: specialistBusiness.id,
                            action: 'APPROVE_SETTLEMENT',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>تایید شرایط جدید</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void respondToAffiliation({
                            affiliationId: aff.id,
                            actorBusinessId: specialistBusiness.id,
                            action: 'REJECT_SETTLEMENT',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-rose-50 hover:text-rose-600 text-amber-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>رد پیشنهاد</span>
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* کلید اختیاری نمایش نام سالن/کلینیک در پروفایل عمومی متخصص */}
                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {aff.showAffiliationPublicly ? (
                      <Eye className="w-4 h-4 text-[#0057FF] shrink-0" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#061138]">
                        نمایش نام سالن/کلینیک در پروفایل عمومی من
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {aff.showAffiliationPublicly
                          ? 'مراجعان در صفحه عمومی شما نام و لینک این مجموعه را می‌بینند.'
                          : 'نام این مجموعه در صفحه عمومی شما مخفی است (حضور شما در صفحه خود مجموعه حفظ می‌شود).'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={aff.showAffiliationPublicly}
                    onClick={() =>
                      void updateAffiliationSettings({
                        affiliationId: aff.id,
                        actorBusinessId: specialistBusiness.id,
                        patch: {
                          showAffiliationPublicly: !aff.showAffiliationPublicly,
                        },
                      })
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      aff.showAffiliationPublicly
                        ? 'bg-[#0057FF]'
                        : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                        aff.showAffiliationPublicly
                          ? '-translate-x-5'
                          : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* درخواست‌های ارسالی در انتظار تایید مدیر مجموعه */}
      {outgoingRequests.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-500">
            درخواست‌های ارسالی در انتظار بررسی مدیر
          </p>
          {outgoingRequests.map((req) => {
            const hostBiz = businesses.find((b) => b.id === req.hostBusinessId);
            return (
              <div
                key={req.id}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-[#061138] truncate">
                  {hostBiz?.name || 'مرکز زیبایی'} · در انتظار تایید مدیر مجموعه
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void respondToAffiliation({
                      affiliationId: req.id,
                      actorBusinessId: specialistBusiness.id,
                      action: 'REMOVE',
                    })
                  }
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer whitespace-nowrap"
                >
                  لغو درخواست
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* فرم جست‌وجو و ارسال درخواست عضویت به یک سالن یا کلینیک */}
      <form
        onSubmit={handleRequestJoin}
        className="pt-3 border-t border-slate-100 space-y-3"
      >
        <p className="text-xs font-extrabold text-[#061138]">
          ارسال درخواست عضویت به سالن یا کلینیک
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 right-3 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={hostSearchQuery}
              onChange={(e) => setHostSearchQuery(e.target.value)}
              placeholder="جست‌وجوی نام سالن یا کلینیک..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={selectedHostId}
            onChange={(e) => setSelectedHostId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
            required
          >
            <option value="">انتخاب سالن یا کلینیک میزبان...</option>
            {hostCenters.map((center) => (
              <option key={center.id} value={center.id}>
                {center.name} ({center.city}، {center.neighborhood})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreferredSettlement('INDEPENDENT_PAYOUT')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                preferredSettlement === 'INDEPENDENT_PAYOUT'
                  ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              بیعانه به حساب خودم
            </button>
            <button
              type="button"
              onClick={() => setPreferredSettlement('HOST_SALON_PAYOUT')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                preferredSettlement === 'HOST_SALON_PAYOUT'
                  ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              بیعانه به حساب مجموعه (درصدی)
            </button>
            {preferredSettlement === 'HOST_SALON_PAYOUT' ? (
              <input
                type="number"
                min={0}
                max={100}
                value={proposedCommission}
                onChange={(e) => setProposedCommission(e.target.value)}
                aria-label="درصد سهم مجموعه"
                className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-extrabold tabular-nums"
              />
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSending || !selectedHostId}
            className="px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>ارسال درخواست همکاری</span>
          </button>
        </div>
      </form>
    </div>
  );
};
