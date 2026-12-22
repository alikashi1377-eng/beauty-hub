import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from './Button';
import { TIMETO_EASE_OUT, TIMETO_SPRING_PANEL } from './MotionPrimitives';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'md' | 'lg';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}) => {
  const pushedHistoryRef = useRef<boolean>(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      if (
        pushedHistoryRef.current &&
        typeof window !== 'undefined' &&
        window.history.state?.timetoOverlay === 'modal'
      ) {
        pushedHistoryRef.current = false;
        try {
          window.history.back();
        } catch {
          // ignore
        }
      } else {
        pushedHistoryRef.current = false;
      }
      return;
    }

    try {
      window.history.pushState({ timetoOverlay: 'modal' }, '');
      pushedHistoryRef.current = true;
    } catch {
      // ignore
    }

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        onCloseRef.current();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="timeto-modal-backdrop"
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18, ease: TIMETO_EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1E1B2E]/55 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            key="timeto-modal-panel"
            initial={
              prefersReduced ? false : { opacity: 0, scale: 0.965, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReduced ? undefined : { opacity: 0, scale: 0.975, y: 8 }
            }
            transition={
              prefersReduced ? { duration: 0 } : TIMETO_SPRING_PANEL
            }
            className={`w-full ${
              size === 'lg' ? 'max-w-3xl' : 'max-w-lg'
            } max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-[#E6E0F5] dark:border-slate-800 shadow-[0_24px_60px_-15px_rgba(30,27,46,0.28)] overflow-hidden my-auto will-change-transform`}
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E6E0F5] dark:border-slate-800 bg-[#FAF8FF] dark:bg-slate-950/60 shrink-0">
              <div className="min-w-0">
                <h2
                  id="modal-title"
                  className="text-sm sm:text-base font-bold text-[#1E1B2E] dark:text-white truncate"
                >
                  {title}
                </h2>
                {description ? (
                  <p className="text-xs font-normal text-[#6B6480] dark:text-slate-400 mt-0.5 line-clamp-1">
                    {description}
                  </p>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                aria-label="بستن پنجره"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="p-4 sm:p-6 text-sm text-[#6B6480] dark:text-slate-300 overflow-y-auto flex-1">
              {children}
            </div>
            {footer ? (
              <div className="flex items-center justify-end gap-2 px-4 sm:px-6 py-3.5 bg-[#FAF8FF] dark:bg-slate-950/60 border-t border-[#E6E0F5] dark:border-slate-800 shrink-0">
                {footer}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
