import React, { useEffect } from 'react';
import { Clock, CheckCircle2, X, Calendar } from 'lucide-react';
import { toPersianDigits } from '../../utils/formatters';

interface BookingPendingApprovalModalProps {
  isOpen: boolean;
  businessName: string;
  serviceTitle: string;
  dateJalali: string;
  timeSlot: string;
  referenceCode?: string;
  onClose: () => void;
  onViewAppointments: () => void;
}

/**
 * پاپ‌آپ اطلاع‌رسانی پس از پرداخت مشتری:
 * توضیح شفاف اینکه نوبت ثبت و پرداخت انجام شده، اما تا زمان تایید صاحب سالن در وضعیت «در انتظار تایید» قرار دارد.
 */
export const BookingPendingApprovalModal: React.FC<
  BookingPendingApprovalModalProps
> = ({
  isOpen,
  businessName,
  serviceTitle,
  dateJalali,
  timeSlot,
  referenceCode,
  onClose,
  onViewAppointments,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="booking-pending-approval-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-pending-approval-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061138]/50 backdrop-blur-xs p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-[420px] rounded-[26px] bg-white dark:bg-slate-900 border border-[#E8EEF6] dark:border-slate-800 p-5 sm:p-6 shadow-[0_24px_60px_-15px_rgba(6,17,56,0.3)] text-right space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن پنجره اطلاع‌رسانی"
          className="absolute top-3.5 left-3.5 w-11 h-11 rounded-full text-[#64748B] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center pt-1 space-y-2.5">
          <div className="w-14 h-14 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-800/60 text-[#D97706] dark:text-amber-400 flex items-center justify-center">
            <Clock className="w-7 h-7" strokeWidth={2.25} />
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#B45309] dark:text-amber-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] dark:text-emerald-400 shrink-0" />
            <span>پرداخت انجام شد · در انتظار تایید صاحب سالن</span>
          </span>

          <h2
            id="booking-pending-approval-title"
            className="text-base font-black text-[#061138] dark:text-white leading-7"
          >
            نوبت شما ثبت شد، اما پس از تایید سالن تکمیل می‌شود
          </h2>

          <p className="text-xs text-[#475569] dark:text-slate-300 leading-6">
            درخواست نوبت و پرداخت شما برای مجموعه «
            <span className="font-extrabold text-[#061138] dark:text-white">
              {businessName}
            </span>
            » ارسال شد. نوبت شما اکنون در حالت{' '}
            <span className="font-extrabold text-[#B45309] dark:text-amber-400">
              در انتظار تایید
            </span>{' '}
            است و پس از تایید صاحب سالن نهایی شده و پیامک تایید برایتان ارسال می‌شود.
          </p>
        </div>

        <div className="rounded-2xl bg-[#F3F6FC] dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/70 p-3.5 space-y-2 text-xs tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400 shrink-0">
              خدمت انتخابی
            </span>
            <span className="font-bold text-[#061138] dark:text-white truncate">
              {serviceTitle}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400 shrink-0 inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#0057FF] dark:text-[#38BDF8]" />
              زمان نوبت
            </span>
            <span className="font-black text-[#061138] dark:text-white">
              {toPersianDigits(dateJalali)} · ساعت {toPersianDigits(timeSlot)}
            </span>
          </div>
          {referenceCode ? (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E2E8F0] dark:border-slate-700">
              <span className="text-[#64748B] dark:text-slate-400 shrink-0">
                کد پیگیری
              </span>
              <span
                dir="ltr"
                className="font-mono font-black text-[#0057FF] dark:text-[#38BDF8]"
              >
                {referenceCode}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            data-testid="booking-pending-modal-confirm"
            onClick={onClose}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            متوجه شدم
          </button>
          <button
            type="button"
            data-testid="booking-pending-modal-appointments"
            onClick={onViewAppointments}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-[#F3F6FC] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-[#061138] dark:text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            مشاهده نوبت‌های من
          </button>
        </div>
      </div>
    </div>
  );
};
