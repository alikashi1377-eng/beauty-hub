import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Gift,
  ShieldCheck,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { SponsoredPlacementSlot } from '../../types';
import {
  computeAdPackagePriceAndTitle,
  formatPriceToman,
  toPersianDigits,
} from '../../utils/formatters';
import {
  resolveBusinessSubscriptionQuotaStatus,
  TIMETO_MONTHLY_PACKAGES,
} from '../../utils/financialEngine';
import {
  computeReferralFirstPlanPricing,
  isBusinessEligibleForReferralDiscount,
  normalizeReferralCodeInput,
  REFERRER_REWARD_TOMAN,
  resolveReferralCodeOwner,
  type ResolvedReferralOwner,
} from '../../utils/referralEngine';
import { Button } from './Button';
import { FormField } from './FormField';
import { Input } from './Input';
import { Modal } from './Modal';
import { Select } from './Select';

export interface CheckoutItemPayload {
  itemType: 'PLAN' | 'AD_PACKAGE' | 'SMS_PACK' | 'WORKSHOPS_ADDON';
  itemId: string;
  itemTitle: string;
  baseAmountToman: number;
  weeklyAmountToman?: number;
  defaultPlacement?: SponsoredPlacementSlot;
  defaultDurationDays?: number;
  defaultLabel?: string;
  defaultCategorySlug?: string;
  defaultNeighborhood?: string;
  smsCount?: number;
}

export const EasyCheckoutModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  item: CheckoutItemPayload | null;
  businessId: string;
  businessName: string;
  onPaymentSuccess?: (item: CheckoutItemPayload) => void;
}> = ({
  isOpen,
  onClose,
  item,
  businessId,
  businessName,
  onPaymentSuccess,
}) => {
  const {
    paymentConfig,
    submitPaymentOrder,
    currentBusiness,
    businesses,
    customers,
    adminUsers,
    appointments,
    activePlanId,
    updateBusinessProfile,
    applyBusinessReferralCode,
    clearBusinessReferralCode,
  } = usePrototypeData();
  const targetBiz =
    businesses.find((b) => b.id === businessId) || currentBusiness;
  const subQuotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: targetBiz,
    appointments,
    activePlanId,
  });

  const [durationDays, setDurationDays] = useState<number>(
    item?.defaultDurationDays && item.defaultDurationDays <= 7 ? 7 : 14
  );
  const [placementSlot, setPlacementSlot] = useState<SponsoredPlacementSlot>(
    item?.defaultPlacement || 'SEARCH_TOP'
  );
  const [customBadgeLabel, setCustomBadgeLabel] = useState<string>(
    item?.defaultLabel || 'پیشنهاد ویژه · رزرو آنی'
  );
  const [planContractAccepted, setPlanContractAccepted] =
    useState<boolean>(false);
  const [contractError, setContractError] = useState<string>('');
  const [modalReferralInput, setModalReferralInput] = useState<string>('');
  const [modalReferralError, setModalReferralError] = useState<string>('');
  const [isConnectingZibal, setIsConnectingZibal] = useState<boolean>(false);
  const [zibalPaymentUrl, setZibalPaymentUrl] = useState<string | null>(null);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);

  React.useEffect(() => {
    if (item) {
      setDurationDays(
        item.defaultDurationDays && item.defaultDurationDays <= 7 ? 7 : 14
      );
      setPlacementSlot(item.defaultPlacement || 'SEARCH_TOP');
      setCustomBadgeLabel(item.defaultLabel || 'پیشنهاد ویژه · رزرو آنی');
      setPlanContractAccepted(false);
      setContractError('');
      setModalReferralInput('');
      setModalReferralError('');
      setZibalPaymentUrl(null);
      setCompletedOrderId(null);
    }
  }, [item, isOpen]);

  if (!item) return null;

  const selectedPlanSpec =
    item.itemType === 'PLAN'
      ? TIMETO_MONTHLY_PACKAGES.find((p) => p.id === item.itemId) ||
        TIMETO_MONTHLY_PACKAGES.find((p) =>
          item.itemTitle.includes(p.name)
        ) ||
        TIMETO_MONTHLY_PACKAGES[0]
      : null;

  const dynamicAdCalc =
    item.itemType === 'AD_PACKAGE'
      ? computeAdPackagePriceAndTitle({
          placementSlot,
          durationDays,
          discountPercent: subQuotaStatus.adDiscountPercent,
          fallbackBaseAmount: item.baseAmountToman,
          fallbackWeeklyAmount: item.weeklyAmountToman,
          fallbackTitle: item.itemTitle,
        })
      : null;

  const activeReferralOwner: ResolvedReferralOwner | null = React.useMemo(() => {
    if (!targetBiz || item.itemType !== 'PLAN') return null;
    if (targetBiz.referredByCode && targetBiz.referredByName) {
      return {
        code: normalizeReferralCodeInput(targetBiz.referredByCode),
        referrerType: targetBiz.referredByType || 'CUSTOMER',
        referrerEntityId: targetBiz.referredByEntityId || '',
        referrerName: targetBiz.referredByName,
        referrerPhone: targetBiz.referredByPhone,
      };
    }
    const candidate = normalizeReferralCodeInput(
      targetBiz.referredByCode || targetBiz.referralCode
    );
    if (!candidate) return null;
    return (
      resolveReferralCodeOwner({
        code: candidate,
        businesses,
        customers,
        adminUsers,
        currentBusiness: targetBiz,
      }).owner || null
    );
  }, [targetBiz, item.itemType, businesses, customers, adminUsers]);

  const referralPricing =
    item.itemType === 'PLAN'
      ? computeReferralFirstPlanPricing({
          planPriceToman: item.baseAmountToman,
          business: targetBiz,
          activeReferralOwner,
        })
      : null;

  const canApplyModalReferral =
    item.itemType === 'PLAN' &&
    Boolean(targetBiz) &&
    isBusinessEligibleForReferralDiscount(targetBiz);

  const computedAmount = dynamicAdCalc
    ? dynamicAdCalc.amountToman
    : referralPricing
      ? referralPricing.finalPayableToman
      : item.baseAmountToman;

  const resolvedItemTitle = dynamicAdCalc
    ? dynamicAdCalc.title
    : item.itemTitle;

  const handleApplyModalReferral = () => {
    if (!targetBiz) return;
    setModalReferralError('');
    const result = applyBusinessReferralCode(targetBiz.id, modalReferralInput);
    if (!result.ok) {
      setModalReferralError(result.error || 'کد معرف واردشده معتبر نیست.');
    } else {
      setModalReferralInput('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContractError('');

    if (item.itemType === 'PLAN' && !planContractAccepted) {
      setContractError(
        `لطفاً ابتدا مفاد قرارداد اشتراک «${selectedPlanSpec?.name || resolvedItemTitle}» را مطالعه کرده و تیک پذیرش آن را فعال نمایید.`
      );
      return;
    }

    setIsConnectingZibal(true);

    let zibalTrackId = `ZBL-${Math.floor(10000000 + Math.random() * 90000000)}`;
    let paymentGatewayUrl: string | null = null;
    const orderId = `ZBL-PL-${Date.now()}`;
    const zibalPurpose =
      item.itemType === 'SMS_PACK'
        ? 'sms_pack'
        : item.itemType === 'PLAN'
          ? 'subscription_plan'
          : item.itemType === 'WORKSHOPS_ADDON'
            ? 'workshops_addon'
            : 'ad_package';
    const resolvedTargetPlanId =
      item.itemType === 'PLAN'
        ? selectedPlanSpec?.code === 'VIP' || item.itemId === 'vip'
          ? 'vip'
          : selectedPlanSpec?.code === 'PRO' || item.itemId === 'pro'
            ? 'pro'
            : 'basic'
        : undefined;
    const hasActiveReferralDiscount = Boolean(
      referralPricing &&
        referralPricing.hasDiscount &&
        referralPricing.discountAmountToman > 0
    );

    const orderPayload = {
      itemType: item.itemType,
      itemId: item.itemId,
      packageTitle:
        item.itemType === 'AD_PACKAGE'
          ? `${resolvedItemTitle} (${toPersianDigits(durationDays)} روزه)`
          : resolvedItemTitle,
      smsCount: item.smsCount,
      targetPlanId: resolvedTargetPlanId,
      planIncludedSms: selectedPlanSpec?.freeMarketingSmsMonthly ?? 0,
      adPlacement: item.itemType === 'AD_PACKAGE' ? placementSlot : undefined,
      durationDays: item.itemType === 'AD_PACKAGE' ? durationDays : undefined,
      requestedLabel:
        item.itemType === 'AD_PACKAGE' ? customBadgeLabel.trim() : undefined,
      requestedCategorySlug: item.defaultCategorySlug,
      requestedNeighborhood: item.defaultNeighborhood,
      originalAmountToman: hasActiveReferralDiscount
        ? referralPricing!.originalPriceToman
        : undefined,
      referralCode: hasActiveReferralDiscount
        ? referralPricing!.owner?.code
        : undefined,
      referralDiscountToman: hasActiveReferralDiscount
        ? referralPricing!.discountAmountToman
        : undefined,
      referrerName: hasActiveReferralDiscount
        ? referralPricing!.owner?.referrerName
        : undefined,
      referrerType: hasActiveReferralDiscount
        ? referralPricing!.owner?.referrerType
        : undefined,
      referrerEntityId: hasActiveReferralDiscount
        ? referralPricing!.owner?.referrerEntityId
        : undefined,
      referrerPhone: hasActiveReferralDiscount
        ? referralPricing!.owner?.referrerPhone
        : undefined,
    };

    try {
      const callbackUrl = `${window.location.origin}${window.location.pathname}?zibal_order=${encodeURIComponent(orderId)}`;
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          merchantId:
            paymentConfig.zibalMerchantId ||
            paymentConfig.zarinpalMerchantId ||
            '',
          purpose: zibalPurpose,
          businessId,
          businessSlug: targetBiz?.slug || '',
          businessName,
          amountToman: computedAmount,
          description: `${resolvedItemTitle} — ${businessName}`,
          orderId,
          callbackUrl,
          orderPayload,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          trackId?: string;
          paymentUrl?: string | null;
        };
        if (data?.trackId) {
          zibalTrackId = String(data.trackId);
        }
        if (data?.paymentUrl) {
          paymentGatewayUrl = data.paymentUrl;
          setZibalPaymentUrl(data.paymentUrl);
        }
      }
    } catch {
      // ادامه در صورت خطای شبکه
    } finally {
      setIsConnectingZibal(false);
    }

    if (item.itemType === 'PLAN' && targetBiz) {
      updateBusinessProfile(targetBiz.id, {
        contractAccepted: true,
        contractAcceptedAtJalali:
          targetBiz.contractAcceptedAtJalali || '۱۴۰۵/۰۸/۲۴',
      });
    }

    if (paymentGatewayUrl) {
      const isEmbeddedInIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (!isEmbeddedInIframe) {
        try {
          window.localStorage.setItem(
            'timeto_pending_business_zibal_order_v1',
            JSON.stringify({
              orderId,
              trackId: zibalTrackId,
              businessId,
              businessName,
              amountToman: computedAmount,
              purpose: zibalPurpose,
              orderPayload,
              createdAt: new Date().toISOString(),
            })
          );
        } catch {
          // ignore storage error
        }
        window.location.href = paymentGatewayUrl;
        return;
      }
    }

    const requiresAdminApproval = item.itemType === 'WORKSHOPS_ADDON';
    const createdOrder = submitPaymentOrder(
      {
        businessId,
        businessName,
        itemType: item.itemType,
        itemId: item.itemId,
        itemTitle:
          item.itemType === 'AD_PACKAGE'
            ? `${resolvedItemTitle} (${toPersianDigits(durationDays)} روزه)`
            : resolvedItemTitle,
        amountToman: computedAmount,
        originalAmountToman: orderPayload.originalAmountToman,
        referralCode: orderPayload.referralCode,
        referralDiscountToman: orderPayload.referralDiscountToman,
        referrerName: orderPayload.referrerName,
        referrerType: orderPayload.referrerType,
        referrerEntityId: orderPayload.referrerEntityId,
        referrerPhone: orderPayload.referrerPhone,
        paymentMethod: 'ZIBAL',
        trackingCode: zibalTrackId,
        requestedPlacement:
          item.itemType === 'AD_PACKAGE' ? placementSlot : undefined,
        requestedDurationDays:
          item.itemType === 'AD_PACKAGE'
            ? durationDays
            : item.itemType === 'WORKSHOPS_ADDON'
              ? item.defaultDurationDays || 30
              : undefined,
        requestedLabel:
          item.itemType === 'AD_PACKAGE' ? customBadgeLabel.trim() : undefined,
        requestedCategorySlug: item.defaultCategorySlug,
        requestedNeighborhood: item.defaultNeighborhood,
        requestedSmsCount: item.smsCount,
      },
      !requiresAdminApproval
    );
    setCompletedOrderId(createdOrder.id);
  };

  const handleFinishAndClose = () => {
    if (onPaymentSuccess && item) {
      onPaymentSuccess(item);
    }
    setCompletedOrderId(null);
    onClose();
  };

  const isWorkshopsAddonCheckout = item.itemType === 'WORKSHOPS_ADDON';

  return (
    <Modal
      isOpen={isOpen}
      onClose={completedOrderId ? handleFinishAndClose : onClose}
      title={
        completedOrderId
          ? isWorkshopsAddonCheckout
            ? 'پرداخت ثبت و برای تایید مدیر کل ارسال شد'
            : 'پرداخت با موفقیت ثبت شد'
          : item.itemType === 'PLAN'
            ? 'تایید قرارداد و پرداخت اشتراک'
            : 'تایید و پرداخت آنلاین'
      }
      description={businessName}
    >
      {completedOrderId ? (
        <div className="space-y-4 text-xs py-1">
          <div
            className={`p-5 rounded-2xl border text-center space-y-2.5 ${
              isWorkshopsAddonCheckout
                ? 'bg-[#FFFBEB] border-[#FDE68A]'
                : 'bg-[#F0FDF4] border-[#BBF7D0]'
            }`}
          >
            <div
              className={`w-11 h-11 rounded-2xl text-white inline-flex items-center justify-center mx-auto ${
                isWorkshopsAddonCheckout ? 'bg-[#D97706]' : 'bg-[#059669]'
              }`}
            >
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h3
              className={`text-sm font-extrabold ${
                isWorkshopsAddonCheckout ? 'text-[#92400E]' : 'text-[#065F46]'
              }`}
            >
              {isWorkshopsAddonCheckout
                ? `پرداخت «${resolvedItemTitle}» ثبت شد و در انتظار تایید مدیر کل است`
                : `سفارش «${resolvedItemTitle}» ثبت و فعال شد`}
            </h3>
            {isWorkshopsAddonCheckout ? (
              <p className="text-xs text-[#78350F] leading-relaxed">
                اطلاعات پرداخت شما به مدیر کل اعلام شد. بلافاصله پس از بررسی و تایید مدیر کل، قفل بخش دوره‌ها و ورکشاپ‌ها به‌صورت خودکار برای شما باز می‌شود.
              </p>
            ) : null}
            <p
              className={`text-xs leading-relaxed ${
                isWorkshopsAddonCheckout ? 'text-[#92400E]' : 'text-[#047857]'
              }`}
            >
              کد رهگیری:{' '}
              <strong dir="ltr" className="font-mono">
                {completedOrderId}
              </strong>
            </p>
            {zibalPaymentUrl ? (
              <div className="pt-1">
                <a
                  href={zibalPaymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0057FF] text-white font-extrabold text-xs hover:bg-[#061138] transition-colors"
                >
                  <span>ادامه در صفحه درگاه زیبال</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : null}
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            fullWidth
            onClick={handleFinishAndClose}
          >
            <span>بازگشت به پنل</span>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* خلاصه سفارش و مبلغ قابل پرداخت */}
          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-[#64748B] block">
                بسته انتخابی
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#1E1B2E] block mt-0.5 leading-snug">
                {resolvedItemTitle}
              </span>
            </div>
            <div className="text-left shrink-0">
              <span className="text-[11px] font-bold text-[#64748B] block">
                مبلغ قابل پرداخت
              </span>
              {dynamicAdCalc && dynamicAdCalc.discountPercent > 0 ? (
                <div className="mt-0.5">
                  <span className="text-[11px] text-[#94A3B8] line-through block tabular-nums">
                    {formatPriceToman(dynamicAdCalc.originalAmountToman)}
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-[#059669] tabular-nums block">
                    {formatPriceToman(computedAmount)}
                  </span>
                  <span className="text-[10px] font-bold text-[#059669] block">
                    {toPersianDigits(dynamicAdCalc.discountPercent)}٪ تخفیف اشتراک
                  </span>
                </div>
              ) : referralPricing?.hasDiscount ? (
                <div className="mt-0.5">
                  <span className="text-[11px] text-[#94A3B8] line-through block tabular-nums">
                    {formatPriceToman(referralPricing.originalPriceToman)}
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-[#059669] tabular-nums block">
                    {formatPriceToman(computedAmount)}
                  </span>
                  <span className="text-[10px] font-bold text-[#059669] block">
                    ۵۰٪ تخفیف کد معرف (نیم‌بها)
                  </span>
                </div>
              ) : (
                <span className="text-sm sm:text-base font-extrabold text-[#0057FF] tabular-nums block mt-0.5">
                  {formatPriceToman(computedAmount)}
                </span>
              )}
            </div>
          </div>

          {/* بخش شفاف‌سازی کد معرف و تخفیف نیم‌بها برای اولین خرید پلن */}
          {item.itemType === 'PLAN' && targetBiz ? (
            referralPricing?.hasDiscount && activeReferralOwner ? (
              <div
                data-testid="checkout-referral-applied"
                className="rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] px-3.5 py-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#065F46]">
                    <Gift className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                    <span>
                      معرف: {activeReferralOwner.referrerName} · کد{' '}
                      <span dir="ltr" className="font-mono">
                        {activeReferralOwner.code}
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => clearBusinessReferralCode(targetBiz.id)}
                    className="text-[10px] font-extrabold text-[#64748B] hover:text-[#DC2626] underline cursor-pointer shrink-0"
                  >
                    حذف کد
                  </button>
                </div>
                <p className="text-[11px] text-[#047857] leading-relaxed tabular-nums">
                  این پکیج به‌صورت نیم‌بها (۵۰٪ تخفیف اولین پلن) محاسبه شد و پس از تایید پرداخت،{' '}
                  {formatPriceToman(REFERRER_REWARD_TOMAN)} اعتبار برای معرف ثبت می‌شود.
                </p>
              </div>
            ) : canApplyModalReferral ? (
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#1E1B2E]">
                    <Gift className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                    <span>کد معرف دارید؟ (۵۰٪ تخفیف اولین پلن)</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={modalReferralInput}
                    onChange={(e) => {
                      setModalReferralInput(
                        normalizeReferralCodeInput(e.target.value)
                      );
                      if (modalReferralError) setModalReferralError('');
                    }}
                    placeholder="TM-482190 یا کد ۶ رقمی"
                    className="flex-1 min-w-0 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-mono font-bold text-[#061138] outline-none focus:border-[#0057FF]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyModalReferral}
                    disabled={!modalReferralInput.trim()}
                    className="px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shrink-0 transition-colors"
                  >
                    اعمال
                  </button>
                </div>
                {modalReferralError ? (
                  <p className="text-[11px] font-bold text-[#B91C1C]">
                    {modalReferralError}
                  </p>
                ) : null}
              </div>
            ) : null
          ) : null}

          {/* تنظیمات جایگاه تبلیغاتی */}
          {item.itemType === 'AD_PACKAGE' ? (
            <div className="space-y-3">
              <div>
                <span className="block text-[11px] font-bold text-[#475569] mb-1.5">
                  مدت نمایش
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
                  {[
                    { days: 7, label: '۷ روزه (۱ هفته)' },
                    { days: 14, label: '۱۴ روزه (۲ هفته)' },
                  ].map((opt) => {
                    const active =
                      (durationDays <= 7 ? 7 : 14) === opt.days;
                    return (
                      <button
                        key={opt.days}
                        type="button"
                        onClick={() => setDurationDays(opt.days)}
                        className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#0057FF] shadow-sm'
                            : 'text-[#64748B] hover:text-[#1E1B2E]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <FormField id="chk-placement" label="محل نمایش">
                <Select
                  id="chk-placement"
                  value={placementSlot}
                  onChange={(e) =>
                    setPlacementSlot(e.target.value as SponsoredPlacementSlot)
                  }
                  options={[
                    {
                      value: 'SEARCH_TOP',
                      label: 'صدر نتایج جست‌وجو',
                    },
                    {
                      value: 'HOME_BANNER',
                      label: 'بنر ویژه صفحه اول',
                    },
                    {
                      value: 'HERO_SPOTLIGHT',
                      label: 'ویترین طلایی صفحه اول + صدر جست‌وجو VIP',
                    },
                  ]}
                />
              </FormField>

              <FormField id="chk-badge" label="متن برچسب روی کارت سالن">
                <Input
                  id="chk-badge"
                  value={customBadgeLabel}
                  onChange={(e) => setCustomBadgeLabel(e.target.value)}
                  placeholder="مثلاً منتخب محله · ۲۰٪ تخفیف"
                />
              </FormField>
            </div>
          ) : null}

          {/* مفاد قرارداد اشتراک (فقط برای خرید پلن ماهانه) */}
          {item.itemType === 'PLAN' && selectedPlanSpec ? (
            <div className="p-3.5 rounded-2xl bg-[#FAF8FF] border border-[#E6E0F5] space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6E0F5]">
                <h3 className="text-xs font-extrabold text-[#1E1B2E]">
                  شرایط اشتراک ۱ ماهه «{selectedPlanSpec.name}»
                </h3>
                <span className="text-[11px] font-extrabold text-[#059669] tabular-nums shrink-0">
                  کارمزد ۰٪
                </span>
              </div>

              <ul className="space-y-1.5 text-[11px] text-[#475569] leading-relaxed list-disc pr-4">
                <li>
                  پذیرش{' '}
                  <strong className="text-[#1E1B2E]">
                    {selectedPlanSpec.monthlyBookingCapLabel}
                  </strong>{' '}
                  با پیامک تایید و یادآوری خودکار
                  {selectedPlanSpec.freeMarketingSmsMonthly > 0
                    ? ` + ${toPersianDigits(selectedPlanSpec.freeMarketingSmsMonthly)} پیامک تبلیغاتی ماهانه`
                    : ''}
                  .
                </li>
                <li>
                  امکان تعریف{' '}
                  <strong className="text-[#1E1B2E]">
                    {selectedPlanSpec.staffLimitLabel}
                  </strong>{' '}
                  و پکیج‌های ترکیبی خدمات.
                </li>
                <li>
                  {selectedPlanSpec.code === 'BASIC'
                    ? 'انتشار استوری پروفایل در این پلن غیرفعال است.'
                    : selectedPlanSpec.code === 'PRO'
                      ? 'انتشار استوری پروفایل، نشان مجموعه تاییدشده و ۱۵٪ تخفیف تبلیغات فعال است.'
                      : 'استوری نامحدود با کادر VIP، نشان منتخب شهر، بخش «دوره‌ها و ورکشاپ‌های آموزشی» (رایگان) و ۳۰٪ تخفیف تبلیغات فعال است.'}
                </li>
                <li>
                  تسویه هفتگی ۱۰۰٪ بیعانه پایه به شماره شبا (شنبه‌ها) بدون
                  کمیسیون پلتفرم.
                </li>
              </ul>

              {contractError ? (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2 text-[11px] font-bold text-[#B91C1C]"
                >
                  <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                  <span>{contractError}</span>
                </div>
              ) : null}

              <label
                htmlFor="modal-plan-contract-checkbox"
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-[#DDD6FE] cursor-pointer select-none"
              >
                <input
                  id="modal-plan-contract-checkbox"
                  type="checkbox"
                  checked={planContractAccepted}
                  onChange={(e) => {
                    setPlanContractAccepted(e.target.checked);
                    if (e.target.checked) setContractError('');
                  }}
                  className="mt-0.5 w-4 h-4 accent-[#7C3AED] rounded cursor-pointer shrink-0"
                />
                <span className="text-[11px] font-bold text-[#1E1B2E] leading-relaxed">
                  شرایط اشتراک ۱ ماهه «{selectedPlanSpec.name}» را مطالعه کرده و
                  می‌پذیرم.
                </span>
              </label>
            </div>
          ) : null}

          {/* توضیح کوتاه و خلوت درگاه پرداخت */}
          <div className="pt-1 space-y-1 text-[11px] text-[#64748B]">
            <div className="flex items-center gap-1.5 text-[#334155] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              <span>
                {isWorkshopsAddonCheckout
                  ? 'درگاه امن زیبال (شاپرک) · پس از پرداخت و تایید مدیر کل قفل افزونه باز می‌شود'
                  : 'درگاه امن زیبال (شاپرک) · فعال‌سازی آنی پس از پرداخت'}
              </span>
            </div>
            <p className="pr-5 text-[#94A3B8]">
              پیش از ورود به درگاه بانکی، فیلترشکن (VPN) را خاموش کنید.
            </p>
          </div>

          <div className="grid grid-cols-[auto_1fr] items-center gap-2 pt-3 border-t border-[#EEF2F7]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              fullWidth
              className="min-w-0"
              disabled={
                isConnectingZibal ||
                (item.itemType === 'PLAN' && !planContractAccepted)
              }
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span className="tabular-nums truncate">
                {isConnectingZibal
                  ? 'در حال اتصال به درگاه...'
                  : `پرداخت ${formatPriceToman(computedAmount)}`}
              </span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
