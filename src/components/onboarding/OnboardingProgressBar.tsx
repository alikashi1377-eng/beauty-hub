import React, { useEffect, useRef, useState } from 'react';
import { ONBOARDING_STAGE_3D_ICONS } from '../../data/timetoAvatars';
import { BusinessType } from '../../types';
import { WizardStageId } from '../../utils/businessOnboardingCatalog';
import { toPersianDigits } from '../../utils/formatters';

export interface OnboardingProgressBarProps {
  currentStep: number;
  totalSteps?: number;
  stageId?: Exclude<WizardStageId, 'WELCOME' | 'CELEBRATION'>;
  businessType?: BusinessType;
}

const STAGE_3D_ICON_ALT: Record<
  keyof typeof ONBOARDING_STAGE_3D_ICONS,
  string
> = {
  STEP_1_ENVIRONMENT: 'شروع راه‌اندازی کسب‌وکار',
  STEP_2_SERVICES: 'انتخاب خدمات مجموعه',
  STEP_TEAM_STAFF: 'معرفی تیم و متخصصان',
  STEP_4_HOURS: 'تنظیم ساعت کاری',
  STEP_5_RULES: 'قواعد رزرو و تسویه',
  STEP_6_PROFILE: 'آماده آنلاین شدن',
};

function resolveStage3dKey(
  stageId: OnboardingProgressBarProps['stageId'],
  clampedStep: number,
  safeTotal: number
): keyof typeof ONBOARDING_STAGE_3D_ICONS {
  if (stageId && stageId in ONBOARDING_STAGE_3D_ICONS) {
    return stageId;
  }
  if (clampedStep >= safeTotal) return 'STEP_6_PROFILE';
  if (clampedStep === 1) return 'STEP_1_ENVIRONMENT';
  if (clampedStep === 2) return 'STEP_2_SERVICES';
  if (safeTotal >= 6 && clampedStep === 3) return 'STEP_TEAM_STAFF';
  if (clampedStep === safeTotal - 1) return 'STEP_5_RULES';
  return 'STEP_4_HOURS';
}

export const OnboardingProgressBar: React.FC<OnboardingProgressBarProps> = ({
  currentStep,
  totalSteps = 5,
  stageId,
}) => {
  const safeTotal = Math.max(1, totalSteps);
  const clampedStep = Math.min(safeTotal, Math.max(1, currentStep));
  const fillPercent = Math.round((clampedStep / safeTotal) * 1000) / 10;

  const activeStageKey = resolveStage3dKey(stageId, clampedStep, safeTotal);
  const activeIconSrc = ONBOARDING_STAGE_3D_ICONS[activeStageKey];
  const activeIconAlt = STAGE_3D_ICON_ALT[activeStageKey];

  const prevStepRef = useRef<number>(clampedStep);
  const [advancePulseKey, setAdvancePulseKey] = useState<number>(0);
  const [isAdvancing, setIsAdvancing] = useState<boolean>(false);

  useEffect(() => {
    if (clampedStep > prevStepRef.current) {
      setIsAdvancing(true);
      setAdvancePulseKey((prev) => prev + 1);
      const timer = window.setTimeout(() => {
        setIsAdvancing(false);
      }, 600);
      prevStepRef.current = clampedStep;
      return () => window.clearTimeout(timer);
    }
    prevStepRef.current = clampedStep;
    return undefined;
  }, [clampedStep]);

  return (
    <div
      dir="rtl"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={safeTotal}
      aria-valuenow={clampedStep}
      aria-label={`پیشرفت ثبت‌نام: مرحله ${toPersianDigits(clampedStep)} از ${toPersianDigits(safeTotal)}`}
      className="w-full pt-1 select-none"
    >
      {/* نوار پیشرفت گرادیانت همراه با آیکون سه‌بعدی متغیر در هر مرحله */}
      <div className="relative h-10 flex items-center">
        {/* مسیر پایه و نوار پرشونده آبی-فیروزه‌ای */}
        <div className="relative w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
          <div
            className="absolute inset-y-0 right-0 rounded-full bg-gradient-to-l from-[#0057FF] via-[#0EA5E9] to-[#00E5FF] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden"
            style={{ width: `${fillPercent}%` }}
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/55 to-transparent animate-timeto-bar-shimmer"
            />
          </div>
        </div>

        {/* آیکون ۳بعدی متحرک روی سر نوار که متناسب با هر مرحله تغییر می‌کند */}
        <div
          className="absolute top-1/2 -translate-y-1/2 transition-[right] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] z-10 pointer-events-none"
          style={{
            right: `clamp(0px, calc(${fillPercent}% - 20px), calc(100% - 40px))`,
          }}
        >
          {/* جرقه آبی لحظه‌ای هنگام ورود به مرحله جدید */}
          {isAdvancing ? (
            <svg
              key={`spark-${advancePulseKey}`}
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="absolute -top-2.5 -left-2.5 w-4 h-4 text-[#0057FF] animate-timeto-spark-burst"
              fill="currentColor"
            >
              <path d="M12 1.5L14.2 8.8L21.5 11L14.2 13.2L12 20.5L9.8 13.2L2.5 11L9.8 8.8L12 1.5Z" />
            </svg>
          ) : null}

          <div
            key={`avatar-${activeStageKey}-${advancePulseKey}`}
            className={`w-10 h-10 rounded-full bg-white border-2 border-[#0057FF] shadow-[0_6px_16px_rgba(0,87,255,0.28)] overflow-hidden ${
              isAdvancing ? 'animate-timeto-scissors-hop' : ''
            }`}
          >
            <img
              src={activeIconSrc}
              alt={activeIconAlt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-105"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
