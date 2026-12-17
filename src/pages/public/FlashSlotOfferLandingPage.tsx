import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Hourglass,
  Lock,
  Sparkles,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import { FlashSlotOfferItem } from '../../types';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { realApiClient } from '../../services/apiClient';
import {
  formatDurationMinutes,
  formatPriceToman,
  toPersianDigits,
} from '../../utils/formatters';
import {
  computeFlashOfferPricing,
  formatFlashCountdownPersian,
  resolveEffectiveFlashOfferStatus,
} from '../../utils/flashSlotOfferLogic';
import { calculateBookingFinancialBreakdown } from '../../utils/financialEngine';

const MOCK_FLASH_OFFERS_STORAGE_KEY = 'timeto_flash_slot_offers_v1';

export const FlashSlotOfferLandingPage: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { dataMode, businesses } = usePrototypeData();

  const [offer, setOffer] = useState<FlashSlotOfferItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        if (dataMode === 'real') {
          const res = await realApiClient.getPublicFlashSlotOffer(token);
          if (alive && res?.item) {
            setOffer(res.item);
            setLoading(false);
            return;
          }
        }
      } catch {
        // fallback to local mock list below
      }

      try {
        const raw = window.localStorage.getItem(MOCK_FLASH_OFFERS_STORAGE_KEY);
        if (raw) {
          const list = JSON.parse(raw) as FlashSlotOfferItem[];
          const found = list.find((o) => o.token === token || o.id === token);
          if (alive && found) {
            setOffer({
              ...found,
              status: resolveEffectiveFlashOfferStatus(found),
            });
            setLoading(false);
            return;
          }
        }
      } catch {
        // ignore
      }

      if (alive) {
        setOffer(null);
        setNotFound(true);
        setLoading(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [token, dataMode]);

  const matchedBusiness = useMemo(
    () =>
      offer
        ? businesses.find(
            (b) => b.id === offer.businessId || b.slug === offer.businessSlug
          )
        : undefined,
    [offer, businesses]
  );

  const effectiveStatus = offer
    ? resolveEffectiveFlashOfferStatus(offer, nowMs)
    : 'EXPIRED';

  const countdown = useMemo(
    () =>
      offer
        ? formatFlashCountdownPersian(offer.expiresAtMs, nowMs)
        : formatFlashCountdownPersian(0, nowMs),
    [offer, nowMs]
  );

  const pricing = useMemo(
    () =>
      offer
        ? computeFlashOfferPricing({
            servicePriceToman: offer.servicePriceToman,
            discountType: offer.discountType,
            discountValue: offer.discountValue,
          })
        : {
            originalPriceToman: 0,
            discountAmountToman: 0,
            finalPriceToman: 0,
            discountBadgeText: null,
          },
    [offer]
  );

  const depositToman = useMemo(() => {
    if (!offer) return 0;
    return calculateBookingFinancialBreakdown({
      totalServicePriceToman: pricing.finalPriceToman,
      depositPercent: matchedBusiness?.depositPercent,
      business: matchedBusiness,
    }).baseDepositToman;
  }, [offer, pricing.finalPriceToman, matchedBusiness]);

  const handleBookNow = () => {
    if (!offer) return;
    navigate(
      `/me/book/${encodeURIComponent(offer.businessSlug)}?flashOffer=${encodeURIComponent(offer.token)}`
    );
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F6F8FC] dark:bg-slate-950 text-[#061138] dark:text-slate-100 flex flex-col items-center justify-center px-4 py-8"
    >
      <div className="w-full max-w-lg">
        {loading ? (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3 shadow-sm">
            <Hourglass className="w-8 h-8 text-[#0057FF] mx-auto" />
            <p className="text-sm font-extrabold">
              در حال بررسی وضعیت ساعت خالی...
            </p>
          </div>
        ) : notFound || !offer ? (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
            <XCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <div className="space-y-1.5">
              <h1 className="text-base font-black">
                این لینک پیشنهاد معتبر نیست
              </h1>
              <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                ممکن است این پیشنهاد توسط سالن حذف شده یا آدرس آن به صورت ناقص کپی شده باشد.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-2xl bg-[#0057FF] text-white text-xs font-extrabold hover:bg-[#0046D5] transition-colors"
            >
              <span>بازگشت به صفحه اصلی</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <div className="px-5 py-5 border-b border-[#EEF2F7] dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/80 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#0057FF] dark:text-[#38BDF8]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>پیشنهاد ساعت خالی فوری</span>
                </span>
                <span className="text-[#64748B] dark:text-slate-400 font-bold">
                  {offer.businessName}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-black text-[#061138] dark:text-white leading-snug">
                {offer.serviceTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#475569] dark:text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#0057FF] dark:text-[#38BDF8]" />
                  {offer.dateJalali}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#0057FF] dark:text-[#38BDF8]" />
                  ساعت {offer.timeSlot}
                </span>
                <span>·</span>
                <span>{formatDurationMinutes(offer.durationMinutes)}</span>
                {offer.specialistName ? (
                  <>
                    <span>·</span>
                    <span>{offer.specialistName}</span>
                  </>
                ) : null}
              </div>
            </div>

            <div className="p-5 space-y-5">
              {effectiveStatus === 'ACTIVE' ? (
                <>
                  <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        فرصت باقی‌مانده برای ثبت این نوبت
                      </div>
                      <div className="text-xs font-semibold text-amber-900/80 dark:text-amber-200/80">
                        پس از پایان زمان، این پیشنهاد به صورت خودکار منقضی می‌شود
                      </div>
                    </div>
                    <div
                      dir="ltr"
                      className="text-lg sm:text-xl font-black text-amber-800 dark:text-amber-300 tabular-nums shrink-0"
                    >
                      {countdown.compactClock}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/50 p-4 space-y-2.5 tabular-nums">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#64748B] dark:text-slate-400">
                        تعرفه خدمت
                      </span>
                      <div className="flex items-center gap-2">
                        {pricing.discountAmountToman > 0 ? (
                          <span className="text-xs font-semibold text-[#94A3B8] line-through">
                            {formatPriceToman(pricing.originalPriceToman)}
                          </span>
                        ) : null}
                        <span className="text-sm font-black text-[#061138] dark:text-white">
                          {formatPriceToman(pricing.finalPriceToman)}
                        </span>
                      </div>
                    </div>

                    {pricing.discountAmountToman > 0 ? (
                      <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                        <span className="inline-flex items-center gap-1 font-bold">
                          <Tag className="w-3.5 h-3.5" />
                          <span>
                            تخفیف این پیشنهاد
                            {offer.discountType === 'PERCENT' &&
                            offer.discountValue
                              ? ` (${toPersianDigits(offer.discountValue)}٪)`
                              : ''}
                          </span>
                        </span>
                        <span className="font-black">
                          − {formatPriceToman(pricing.discountAmountToman)}
                        </span>
                      </div>
                    ) : null}

                    <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[#061138] dark:text-white">
                        بیعانه آنلاین جهت قطعی‌سازی
                      </span>
                      <span className="text-sm font-black text-[#0057FF] dark:text-[#38BDF8]">
                        {formatPriceToman(depositToman)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                    {offer.holdMode === 'EXCLUSIVE' ? (
                      <Lock className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                    ) : (
                      <Users className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                    )}
                    <p>
                      {offer.holdMode === 'EXCLUSIVE'
                        ? 'این ساعت تا پایان مهلت به صورت اختصاصی برای دارنده این لینک نگهداری شده است.'
                        : 'این ساعت به صورت رقابتی ارسال شده و برای اولین نفری که بیعانه را پرداخت کند ثبت می‌شود.'}
                    </p>
                  </div>

                  {offer.note ? (
                    <div className="rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-[#334155] dark:text-slate-200 leading-relaxed">
                      {offer.note}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleBookNow}
                    className="w-full min-h-[48px] rounded-2xl bg-[#0057FF] hover:bg-[#0046D5] text-white text-sm font-black inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>رزرو فوری این ساعت و پرداخت بیعانه</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="py-4 text-center space-y-4">
                  {effectiveStatus === 'CLAIMED' ? (
                    <CheckCircle2 className="w-10 h-10 text-[#0057FF] mx-auto" />
                  ) : (
                    <XCircle className="w-10 h-10 text-[#94A3B8] mx-auto" />
                  )}
                  <div className="space-y-1.5">
                    <h2 className="text-base font-black text-[#061138] dark:text-white">
                      {effectiveStatus === 'CLAIMED'
                        ? 'این ساعت خالی رزرو شد'
                        : effectiveStatus === 'CANCELLED'
                          ? 'این پیشنهاد توسط سالن لغو شده است'
                          : 'مهلت این پیشنهاد به پایان رسید'}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                      می‌توانید سایر ساعت‌های آزاد {offer.businessName} را مشاهده کرده و نوبت خود را به صورت آنلاین ثبت کنید.
                    </p>
                  </div>
                  <Link
                    to={`/me/book/${encodeURIComponent(offer.businessSlug)}`}
                    className="inline-flex items-center justify-center gap-2 w-full min-h-[46px] rounded-2xl bg-[#061138] dark:bg-white text-white dark:text-[#061138] text-xs font-black hover:opacity-90 transition-opacity"
                  >
                    <span>مشاهده سایر ساعت‌های آزاد {offer.businessName}</span>
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
