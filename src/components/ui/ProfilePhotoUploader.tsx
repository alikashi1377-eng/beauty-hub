import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Camera,
  Trash2,
  Upload,
  Sparkles,
  ImagePlus,
  Move,
  ZoomIn,
  ZoomOut,
  Crop,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';

export interface CropAreaPixels {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StudioAdjustments {
  brightness?: number;
  contrast?: number;
  saturate?: number;
  flipH?: boolean;
}

/**
 * برش، چرخش، قرینه‌سازی و بهینه‌سازی تصویر با HTML5 Canvas و خروجی کم‌حجم WebP
 */
export async function getCroppedPhotoDataUrl(
  imageSrc: string,
  pixelCrop: CropAreaPixels,
  rotation = 0,
  targetWidth = 720,
  targetHeight = 720,
  adjustments?: StudioAdjustments
): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const rotRad = (rotation * Math.PI) / 180;
        const bBoxWidth =
          Math.abs(Math.cos(rotRad) * image.width) +
          Math.abs(Math.sin(rotRad) * image.height);
        const bBoxHeight =
          Math.abs(Math.sin(rotRad) * image.width) +
          Math.abs(Math.cos(rotRad) * image.height);

        const rotCanvas = document.createElement('canvas');
        rotCanvas.width = Math.max(1, Math.round(bBoxWidth));
        rotCanvas.height = Math.max(1, Math.round(bBoxHeight));
        const rotCtx = rotCanvas.getContext('2d');
        if (!rotCtx) {
          reject(new Error('مرورگر از پردازش تصویر پشتیبانی نمی‌کند.'));
          return;
        }

        rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
        rotCtx.rotate(rotRad);
        if (adjustments?.flipH) {
          rotCtx.scale(-1, 1);
        }
        rotCtx.translate(-image.width / 2, -image.height / 2);
        rotCtx.drawImage(image, 0, 0);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = targetWidth;
        outCanvas.height = targetHeight;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          reject(new Error('مرورگر از برش تصویر پشتیبانی نمی‌کند.'));
          return;
        }

        outCtx.fillStyle = '#FFFFFF';
        outCtx.fillRect(0, 0, targetWidth, targetHeight);
        outCtx.imageSmoothingEnabled = true;
        outCtx.imageSmoothingQuality = 'high';

        outCtx.drawImage(
          rotCanvas,
          pixelCrop.x,
          pixelCrop.y,
          pixelCrop.width,
          pixelCrop.height,
          0,
          0,
          targetWidth,
          targetHeight
        );

        const webpUrl = outCanvas.toDataURL('image/webp', 0.84);
        if (webpUrl.startsWith('data:image/webp')) {
          resolve(webpUrl);
        } else {
          resolve(outCanvas.toDataURL('image/jpeg', 0.84));
        }
      } catch (err) {
        reject(err);
      }
    };
    image.onerror = () => reject(new Error('خطا در بارگذاری تصویر برای برش.'));
    image.src = imageSrc;
  });
}

/**
 * فشرده‌سازی و تغییر ابعاد هوشمند تصویر در مرورگر (HTML5 Canvas) با خروجی کم‌حجم WebP
 */
export async function resizeImageFileToDataUrl(
  file: File,
  maxDimension = 1280,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('لطفاً فقط فایل تصویری (JPG, PNG, WEBP) انتخاب کنید.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('فایل تصویر معتبر نیست.'));
      img.onload = () => {
        try {
          let width = img.width;
          let height = img.height;

          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          const webpDataUrl = canvas.toDataURL('image/webp', quality);
          if (webpDataUrl.startsWith('data:image/webp')) {
            resolve(webpDataUrl);
          } else {
            resolve(canvas.toDataURL('image/jpeg', quality));
          }
        } catch {
          resolve(String(reader.result));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * تولید خروجی برش‌خورده با پشتیبانی کامل از جابجایی (pan)، بزرگ‌نمایی (zoom)، چرخش ۹۰ درجه (rotationDeg) و قرینه افقی (flipH)
 */
export async function renderPositionedPhotoDataUrl(
  src: string,
  zoom: number,
  panXPercent: number,
  panYPercent: number,
  outW = 720,
  outH = 720,
  rotationDeg = 0,
  flipH = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, outW, outH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const normalizedRot = ((rotationDeg % 360) + 360) % 360;
        const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;
        const effW = isQuarterTurn ? img.height : img.width;
        const effH = isQuarterTurn ? img.width : img.height;
        const effAspect = effW / Math.max(1, effH);
        const frameAspect = outW / Math.max(1, outH);

        const scaleCover =
          effAspect > frameAspect
            ? outH / Math.max(1, effH)
            : outW / Math.max(1, effW);

        const drawW = img.width * scaleCover * zoom;
        const drawH = img.height * scaleCover * zoom;

        const centerX = outW / 2 + (panXPercent / 100) * outW;
        const centerY = outH / 2 + (panYPercent / 100) * outH;

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate((normalizedRot * Math.PI) / 180);
        if (flipH) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        const webpUrl = canvas.toDataURL('image/webp', 0.85);
        if (webpUrl.startsWith('data:image/webp')) {
          resolve(webpUrl);
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        }
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('خطا در بارگذاری تصویر.'));
    img.src = src;
  });
}

export interface InstagramCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  aspectRatio: number;
  isRoundMask: boolean;
  title: string;
  initialZoom: number;
  initialPan: { x: number; y: number };
  initialRotation: number;
  initialFlipH: boolean;
  onCancel: () => void;
  onApply: (state: {
    zoom: number;
    pan: { x: number; y: number };
    rotation: number;
    flipH: boolean;
  }) => Promise<void>;
}

export const InstagramCropModal: React.FC<InstagramCropModalProps> = ({
  isOpen,
  imageSrc,
  aspectRatio,
  isRoundMask,
  title,
  initialZoom,
  initialPan,
  initialRotation,
  initialFlipH,
  onCancel,
  onApply,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [zoom, setZoom] = useState(Math.max(1, initialZoom));
  const [pan, setPan] = useState(initialPan);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    startZoom: number;
  } | null>(null);

  const isWide = aspectRatio > 1.35;
  const effectiveFrameAspect = isWide ? 16 / 9 : aspectRatio > 1.2 ? 4 / 3 : 1;

  const getCoverBasePercentages = useCallback(
    (nat: { w: number; h: number } | null) => {
      if (!nat || nat.w <= 0 || nat.h <= 0) {
        return { baseWidthPct: 100, baseHeightPct: 100 };
      }
      const imgAspect = nat.w / nat.h;
      if (imgAspect > effectiveFrameAspect) {
        return {
          baseWidthPct: (imgAspect / effectiveFrameAspect) * 100,
          baseHeightPct: 100,
        };
      }
      return {
        baseWidthPct: 100,
        baseHeightPct: (effectiveFrameAspect / imgAspect) * 100,
      };
    },
    [effectiveFrameAspect]
  );

  const clampPan = useCallback(
    (
      nextPan: { x: number; y: number },
      nextZoom: number,
      nat: { w: number; h: number } | null
    ) => {
      const { baseWidthPct, baseHeightPct } = getCoverBasePercentages(nat);
      const maxPanX = Math.max(0, (baseWidthPct * nextZoom - 100) / 2);
      const maxPanY = Math.max(0, (baseHeightPct * nextZoom - 100) / 2);
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, nextPan.x)),
        y: Math.max(-maxPanY, Math.min(maxPanY, nextPan.y)),
      };
    },
    [getCoverBasePercentages]
  );

  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    const safeZoom = Math.max(1, initialZoom);
    setZoom(safeZoom);
    setPan(initialPan);
    activePointersRef.current.clear();
    dragStartRef.current = null;
    pinchStartRef.current = null;

    let cancelled = false;
    const syncNatural = (w: number, h: number) => {
      if (cancelled || w <= 0 || h <= 0) return;
      const nat = { w, h };
      setNaturalSize(nat);
      setPan((prev) => clampPan(prev, safeZoom, nat));
    };

    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
      syncNatural(el.naturalWidth, el.naturalHeight);
    } else {
      const probe = new Image();
      probe.onload = () => syncNatural(probe.naturalWidth, probe.naturalHeight);
      probe.src = imageSrc;
    }

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    imageSrc,
    initialZoom,
    initialPan,
    initialRotation,
    initialFlipH,
    clampPan,
  ]);

  const applyZoomWithClamp = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = Number(Math.max(1, Math.min(3, nextZoomRaw)).toFixed(2));
      setZoom(nextZoom);
      setPan((prev) => clampPan(prev, nextZoom, naturalSize));
    },
    [clampPan, naturalSize]
  );

  if (!isOpen || !imageSrc) return null;

  const { baseWidthPct, baseHeightPct } = getCoverBasePercentages(naturalSize);
  const clampedPan = clampPan(pan, zoom, naturalSize);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), startZoom: zoom };
      dragStartRef.current = null;
      setDragging(true);
      return;
    }

    setDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: clampedPan.x,
      startY: clampedPan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId) || !stageRef.current) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      applyZoomWithClamp(pinchStartRef.current.startZoom * ratio);
      return;
    }

    if (!dragging || !dragStartRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const dx =
      ((e.clientX - dragStartRef.current.clientX) / Math.max(1, rect.width)) *
      100;
    const dy =
      ((e.clientY - dragStartRef.current.clientY) / Math.max(1, rect.height)) *
      100;
    setPan(
      clampPan(
        {
          x: dragStartRef.current.startX + dx,
          y: dragStartRef.current.startY + dy,
        },
        zoom,
        naturalSize
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setDragging(false);
      dragStartRef.current = null;
    } else if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragStartRef.current = {
        clientX: remaining.x,
        clientY: remaining.y,
        startX: clampedPan.x,
        startY: clampedPan.y,
      };
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    applyZoomWithClamp(zoom + delta);
  };

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await onApply({ zoom, pan: clampedPan, rotation: 0, flipH: false });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="profile-photo-crop-modal"
      data-no-swipe="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#02081D]/85 backdrop-blur-md p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B132B] text-white border border-white/15 shadow-2xl overflow-hidden flex flex-col">
        {/* هدر کادر دایره‌ای مشابه اینستاگرام */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#0057FF]/25 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Crop className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-extrabold text-white truncate">
                {title}
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5">
                {isRoundMask && !isWide
                  ? 'عکس را داخل کادر دایره‌ای جابه‌جا یا بزرگ‌نمایی کنید'
                  : 'تصویر را در کادر جابه‌جا یا بزرگ‌نمایی کنید'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="بستن تنظیم کادر"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* بوم تعاملی مشابه اینستاگرام با قاب دایره‌ای */}
        <div className="px-5 pt-5 pb-3 bg-[#02081D] flex flex-col items-center justify-center gap-3">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{
              touchAction: 'none',
              aspectRatio: isWide
                ? '16 / 9'
                : aspectRatio > 1.2
                  ? '4 / 3'
                  : '1 / 1',
            }}
            className={`relative w-full ${
              isWide ? 'max-w-md rounded-2xl' : 'max-w-[280px] rounded-2xl'
            } overflow-hidden bg-[#0F172A] shadow-[0_0_32px_rgba(0,87,255,0.22)] select-none ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="پیش‌نمایش تنظیم عکس"
              draggable={false}
              onLoad={(e) => {
                const imgEl = e.currentTarget;
                if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
                  const nat = { w: imgEl.naturalWidth, h: imgEl.naturalHeight };
                  setNaturalSize(nat);
                  setPan((prev) => clampPan(prev, zoom, nat));
                }
              }}
              style={{
                position: 'absolute',
                left: `calc(50% + ${clampedPan.x}%)`,
                top: `calc(50% + ${clampedPan.y}%)`,
                width: `${baseWidthPct}%`,
                height: `${baseHeightPct}%`,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(-50%, -50%) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="pointer-events-none select-none"
            />

            {/* در حالت پروفایل دایره‌ای فقط ماسک تمیز دایره‌ای اینستاگرام نمایش داده شود */}
            {isRoundMask && !isWide ? (
              <div
                data-testid="instagram-circle-mask"
                className="pointer-events-none absolute inset-0 rounded-full ring-[999px] ring-[#02081D]/70 border-2 border-white/90"
                aria-hidden="true"
              />
            ) : (
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 border border-white/30">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/15" />
                ))}
              </div>
            )}
          </div>

          <p className="text-[11px] font-bold text-slate-300 inline-flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>
              {isRoundMask && !isWide
                ? 'با کشیدن عکس، دقیقاً بخش داخل دایره را انتخاب کنید'
                : 'با کشیدن یا زوم، کادر دلخواه تصویر را تنظیم کنید'}
            </span>
          </p>
        </div>

        {/* کنترل ساده بزرگ‌نمایی و ذخیره */}
        <div className="p-4 space-y-3.5 bg-[#0B132B] border-t border-white/10">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>بزرگ‌نمایی</span>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-[#38BDF8]">
                  {Math.round(zoom * 100)}٪
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3 h-3 text-slate-300" />
                  <span>حالت اولیه</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2.5" dir="ltr">
              <button
                type="button"
                onClick={() => applyZoomWithClamp(zoom - 0.15)}
                aria-label="کوچک‌نمایی"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={Math.max(1, zoom)}
                onChange={(e) => applyZoomWithClamp(Number(e.target.value))}
                aria-label="میزان بزرگ‌نمایی تصویر"
                className="w-full accent-[#38BDF8] h-2 bg-white/15 rounded-lg cursor-pointer"
              />
              <button
                type="button"
                onClick={() => applyZoomWithClamp(zoom + 0.15)}
                aria-label="بزرگ‌نمایی"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirm()}
              data-testid="confirm-crop-photo-btn"
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'در حال ذخیره...' : 'تایید و ذخیره عکس'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
            >
              انصراف
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface ProfilePhotoUploaderProps {
  value?: string;
  onChange: (dataUrl: string, sizeKb?: number) => void;
  label?: string;
  hint?: string;
  helperText?: string;
  placeholderName?: string;
  businessName?: string;
  aspectRatio?: number | '1:1' | '4:3' | '16:9' | string;
  shape?: 'square' | 'round' | 'banner';
  enableCoverBannerOption?: boolean;
  coverValue?: string;
  onCoverChange?: (newCover: string) => void;
}

export const ProfilePhotoUploader: React.FC<ProfilePhotoUploaderProps> = ({
  value,
  onChange,
  label = 'عکس پروفایل یا لوگوی مرکز زیبایی',
  hint = 'هر عکسی با هر ابعادی می‌توانید انتخاب کنید؛ سپس بخش دلخواه را داخل کادر دایره‌ای جابه‌جا و تنظیم کنید.',
  helperText,
  placeholderName,
  businessName,
  aspectRatio = 1,
  shape = 'square',
  enableCoverBannerOption = false,
  coverValue,
  onCoverChange,
}) => {
  const effectiveHint = helperText !== undefined ? helperText : hint;
  const effectivePlaceholder = businessName || placeholderName || 'تایم‌تو';
  const numericAspectRatio =
    typeof aspectRatio === 'number'
      ? aspectRatio
      : aspectRatio === '16:9'
        ? 16 / 9
        : aspectRatio === '4:3'
          ? 4 / 3
          : 1;
  const isWideMainFrame = numericAspectRatio > 1.35 || shape === 'banner';
  const isRoundMainFrame =
    (shape === 'round' || enableCoverBannerOption) && !isWideMainFrame;

  const inputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const lastEmittedMainRef = useRef<string>(value || '');
  const lastEmittedCoverRef = useRef<string>(coverValue || '');

  // نگه داشتن تصویر اصلی آپلودشده جهت تنظیم مجدد کادر بدون افت کیفیت
  const [sourceImageUrl, setSourceImageUrl] = useState<string>(value || '');
  const [pendingMainSourceUrl, setPendingMainSourceUrl] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [editorTarget, setEditorTarget] = useState<'main' | 'cover' | null>(null);

  // استیت اختصاصی بنر عریض بالای پروفایل
  const [coverSourceUrl, setCoverSourceUrl] = useState<string>(coverValue || '');
  const [coverZoom, setCoverZoom] = useState<number>(1);
  const [coverPan, setCoverPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [coverLoading, setCoverLoading] = useState<boolean>(false);

  // همگام‌سازی ایمن زمانی که مقدار اولیه از بیرون پاک یا جایگزین شود
  useEffect(() => {
    const incoming = value || '';
    if (!incoming) {
      lastEmittedMainRef.current = '';
      setSourceImageUrl('');
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else if (incoming !== lastEmittedMainRef.current) {
      lastEmittedMainRef.current = incoming;
      setSourceImageUrl(incoming);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [value]);

  useEffect(() => {
    const incoming = coverValue || '';
    if (!incoming) {
      lastEmittedCoverRef.current = '';
      setCoverSourceUrl('');
      setCoverZoom(1);
      setCoverPan({ x: 0, y: 0 });
    } else if (incoming !== lastEmittedCoverRef.current) {
      lastEmittedCoverRef.current = incoming;
      setCoverSourceUrl(incoming);
      setCoverZoom(1);
      setCoverPan({ x: 0, y: 0 });
    }
  }, [coverValue]);

  const commitPositionedImage = useCallback(
    async (
      src: string,
      nextZoom: number,
      nextPan: { x: number; y: number },
      nextRotation: number,
      nextFlipH: boolean
    ) => {
      if (!src) return;
      try {
        const outW =
          numericAspectRatio > 1.35
            ? 1280
            : numericAspectRatio > 1.15
              ? 960
              : 720;
        const outH = Math.round(outW / Math.max(0.5, numericAspectRatio));
        const resultDataUrl = await renderPositionedPhotoDataUrl(
          src,
          nextZoom,
          nextPan.x,
          nextPan.y,
          outW,
          outH,
          nextRotation,
          nextFlipH
        );
        lastEmittedMainRef.current = resultDataUrl;
        const approxKb = Math.max(
          1,
          Math.round((resultDataUrl.length * 0.75) / 1024)
        );
        onChange(resultDataUrl, approxKb);
      } catch {
        // در صورت خطای CORS روی تصاویر خارجی، همان آدرس فعلی حفظ شود
      }
    },
    [numericAspectRatio, onChange]
  );

  const commitPositionedCover = useCallback(
    async (
      src: string,
      nextZoom: number,
      nextPan: { x: number; y: number },
      nextRotation: number,
      nextFlipH: boolean
    ) => {
      if (!src || !onCoverChange) return;
      try {
        const resultDataUrl = await renderPositionedPhotoDataUrl(
          src,
          nextZoom,
          nextPan.x,
          nextPan.y,
          1280,
          720,
          nextRotation,
          nextFlipH
        );
        lastEmittedCoverRef.current = resultDataUrl;
        onCoverChange(resultDataUrl);
      } catch {
        // ignore CORS on external urls
      }
    },
    [onCoverChange]
  );

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const optimizedSource = await resizeImageFileToDataUrl(file, 1600, 0.9);
      if (isRoundMainFrame) {
        // حالت اینستاگرامی: هر عکسی با هر ابعادی باز می‌شود و کاربر بخش داخل دایره را انتخاب می‌کند
        setPendingMainSourceUrl(optimizedSource);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setEditorTarget('main');
      } else {
        setSourceImageUrl(optimizedSource);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        await commitPositionedImage(
          optimizedSource,
          1,
          { x: 0, y: 0 },
          0,
          false
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در بارگذاری تصویر انتخابی.'
      );
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleCoverFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !onCoverChange) return;
    setError('');
    setCoverLoading(true);
    try {
      const optimizedCover = await resizeImageFileToDataUrl(file, 1600, 0.9);
      setCoverSourceUrl(optimizedCover);
      setCoverZoom(1);
      setCoverPan({ x: 0, y: 0 });
      await commitPositionedCover(optimizedCover, 1, { x: 0, y: 0 }, 0, false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در بارگذاری تصویر بنر.'
      );
    } finally {
      setCoverLoading(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const activePreviewUrl = value || sourceImageUrl || '';
  const activeCoverPreviewUrl = coverValue || coverSourceUrl || '';

  return (
    <div
      data-no-swipe="true"
      data-testid="profile-photo-uploader-root"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-5"
    >
      {/* بخش ۱: آپلود و پیش‌نمایش تصویر اصلی */}
      <div
        className={`flex flex-col ${
          isWideMainFrame ? 'gap-3.5' : 'sm:flex-row items-center gap-4'
        }`}
      >
        <div
          className={`flex flex-col items-center gap-2 shrink-0 ${
            isWideMainFrame ? 'w-full' : ''
          }`}
        >
          <div
            className={`relative overflow-hidden border-2 border-[#0057FF]/35 bg-[#0F172A] shadow-sm flex items-center justify-center select-none cursor-pointer group ${
              isWideMainFrame
                ? 'w-full aspect-video rounded-2xl'
                : isRoundMainFrame
                  ? 'w-32 h-32 sm:w-36 sm:h-36 rounded-full'
                  : 'w-32 h-32 sm:w-36 sm:h-36 rounded-2xl'
            }`}
            onClick={() => {
              if (activePreviewUrl) {
                setPendingMainSourceUrl('');
                setEditorTarget('main');
              } else {
                inputRef.current?.click();
              }
            }}
            title={
              activePreviewUrl
                ? 'برای جابه‌جایی عکس در کادر کلیک کنید'
                : 'انتخاب تصویر'
            }
          >
            {activePreviewUrl ? (
              <>
                <img
                  src={activePreviewUrl}
                  alt={effectivePlaceholder}
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none select-none"
                />
                <div className="pointer-events-none absolute inset-0 bg-[#061138]/0 group-hover:bg-[#061138]/35 transition-colors flex items-end justify-center pb-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#061138]/85 backdrop-blur-xs text-[10px] font-bold text-white inline-flex items-center gap-1">
                    <Crop className="w-3 h-3 text-[#38BDF8]" />
                    <span>تنظیم کادر</span>
                  </span>
                </div>
              </>
            ) : (
              <div className="text-center p-4 text-white">
                <Camera className="w-7 h-7 mx-auto mb-1.5 text-[#00E5FF]" />
                <span className="text-xs font-extrabold block">
                  {isWideMainFrame ? 'انتخاب تصویر عریض' : 'انتخاب عکس'}
                </span>
                <span className="text-[10px] text-slate-300 mt-0.5 block">
                  هر ابعاد دلخواه
                </span>
              </div>
            )}
          </div>
        </div>

        <div
          className={`flex-1 space-y-3 w-full ${
            isWideMainFrame ? 'text-right' : 'text-center sm:text-right'
          }`}
        >
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-[#061138]">
              {enableCoverBannerOption
                ? '۱. عکس پروفایل و لوگوی سالن'
                : label}
            </p>
            {effectiveHint ? (
              <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                {effectiveHint}
              </p>
            ) : null}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />

          <div
            className={`flex flex-wrap items-center gap-2 ${
              isWideMainFrame ? 'justify-start' : 'justify-center sm:justify-start'
            }`}
          >
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {loading
                  ? 'در حال پردازش...'
                  : activePreviewUrl
                    ? 'تغییر عکس'
                    : 'انتخاب عکس از گوشی / سیستم'}
              </span>
            </button>

            {activePreviewUrl ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPendingMainSourceUrl('');
                    setEditorTarget('main');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] border border-[#BFDBFE] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>تنظیم کادر</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    lastEmittedMainRef.current = '';
                    setSourceImageUrl('');
                    setPendingMainSourceUrl('');
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                    onChange('');
                  }}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#EF4444] border border-[#FECACA] text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف</span>
                </button>
              </>
            ) : null}
          </div>

          {error ? (
            <p className="text-xs font-bold text-[#EF4444]">{error}</p>
          ) : null}
        </div>
      </div>

      {/* بخش ۲: آپلود و تنظیم مجزای بنر عریض بالای صفحه پروفایل (اختیاری) */}
      {enableCoverBannerOption && onCoverChange ? (
        <div className="pt-4 border-t border-[#CBD5E1] space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#061138]">
                ۲. بنر بالای صفحه پروفایل (اختیاری)
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                تصویر افقی دلخواه برای هدر بالای صفحه سالن انتخاب کنید؛ در صورت نیاز می‌توانید کادر آن را جابه‌جا کنید.
              </p>
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverFileSelect}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={coverLoading}
                onClick={() => coverInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>
                  {coverLoading
                    ? 'در حال پردازش...'
                    : activeCoverPreviewUrl
                      ? 'تغییر بنر'
                      : 'انتخاب بنر'}
                </span>
              </button>
              {activeCoverPreviewUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditorTarget('cover')}
                    className="px-3 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] border border-[#BFDBFE] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>تنظیم کادر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      lastEmittedCoverRef.current = '';
                      setCoverSourceUrl('');
                      setCoverZoom(1);
                      setCoverPan({ x: 0, y: 0 });
                      onCoverChange('');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#EF4444] border border-[#FECACA] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {activeCoverPreviewUrl ? (
            <div
              onClick={() => setEditorTarget('cover')}
              className="relative w-full aspect-video max-h-52 rounded-2xl overflow-hidden border-2 border-[#0057FF]/35 bg-[#0F172A] cursor-pointer group"
            >
              <img
                src={activeCoverPreviewUrl}
                alt="بنر پروفایل"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-[#061138]/80 text-[10px] font-bold text-white inline-flex items-center gap-1">
                <Crop className="w-3 h-3 text-[#00E5FF]" />
                <span>کلیک برای تنظیم کادر بنر</span>
              </div>
            </div>
          ) : null}

          {activePreviewUrl || activeCoverPreviewUrl ? (
            <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#061138] inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#0057FF]" />
                  <span>پیش‌نمایش نمایش به مشتریان:</span>
                </span>
                <span className="text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full border border-[#A7F3D0]">
                  همگام در تمام صفحات ✓
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                <div className="sm:col-span-7 rounded-2xl border border-[#CBD5E1] bg-[#FAF8FF] p-2.5 space-y-2">
                  <span className="text-[10px] font-extrabold text-[#475569] block">
                    نمای بالای صفحه پروفایل (بنر + آواتار):
                  </span>
                  <div className="relative">
                    <div className="relative h-28 rounded-xl overflow-hidden bg-[#0B132B] border border-[#E2E8F0]">
                      {activeCoverPreviewUrl ? (
                        <img
                          src={activeCoverPreviewUrl}
                          alt="پیش‌نمایش بنر"
                          className="w-full h-full object-cover object-center"
                        />
                      ) : activePreviewUrl ? (
                        <>
                          <img
                            src={activePreviewUrl}
                            alt=""
                            aria-hidden="true"
                            className="w-full h-full object-cover blur-xl scale-110 opacity-65"
                          />
                          <img
                            src={activePreviewUrl}
                            alt="پیش‌نمایش بنر هوشمند"
                            className="relative z-[1] w-full h-full object-contain object-center"
                          />
                        </>
                      ) : null}
                      <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#1E1B2E]/75 via-transparent to-black/20" />
                    </div>
                    <div className="relative z-10 -mt-6 mx-3 rounded-xl bg-white border border-[#E6E0F5] p-2.5 flex items-center gap-2.5 shadow-xs">
                      <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-white bg-[#E2E8F0] shrink-0">
                        {activePreviewUrl || activeCoverPreviewUrl ? (
                          <img
                            src={activePreviewUrl || activeCoverPreviewUrl}
                            alt="آواتار"
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#1E1B2E] truncate">
                          {effectivePlaceholder}
                        </p>
                        <p className="text-[10px] text-[#64748B] truncate">
                          {activeCoverPreviewUrl
                            ? 'بنر اختصاصی + عکس پروفایل'
                            : 'نمایش هماهنگ در پروفایل'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-5 rounded-2xl border border-[#CBD5E1] bg-[#FAF8FF] p-2.5 flex flex-col justify-between space-y-2">
                  <span className="text-[10px] font-extrabold text-[#475569] block">
                    نمای کارت در صفحه اصلی:
                  </span>
                  <div className="relative h-36 rounded-xl overflow-hidden bg-slate-900 border border-[#CBD5E1]">
                    {activePreviewUrl || activeCoverPreviewUrl ? (
                      <img
                        src={activePreviewUrl || activeCoverPreviewUrl}
                        alt="پیش‌نمایش کارت"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/85 via-transparent to-transparent" />
                    <div className="absolute bottom-2 inset-x-2.5 text-white">
                      <p className="text-xs font-extrabold truncate">
                        {effectivePlaceholder}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* مودال کادر دایره‌ای مشابه اینستاگرام (فقط جابه‌جایی و بزرگ‌نمایی) */}
      <InstagramCropModal
        isOpen={editorTarget === 'main'}
        imageSrc={pendingMainSourceUrl || sourceImageUrl || activePreviewUrl}
        aspectRatio={numericAspectRatio}
        isRoundMask={isRoundMainFrame}
        title={
          isWideMainFrame
            ? 'تنظیم کادر تصویر'
            : 'تنظیم عکس پروفایل در کادر دایره‌ای'
        }
        initialZoom={zoom}
        initialPan={pan}
        initialRotation={0}
        initialFlipH={false}
        onCancel={() => {
          setPendingMainSourceUrl('');
          setEditorTarget(null);
        }}
        onApply={async (next) => {
          const baseSrc =
            pendingMainSourceUrl || sourceImageUrl || activePreviewUrl;
          setSourceImageUrl(baseSrc);
          setPendingMainSourceUrl('');
          setZoom(next.zoom);
          setPan(next.pan);
          await commitPositionedImage(baseSrc, next.zoom, next.pan, 0, false);
          setEditorTarget(null);
        }}
      />

      <InstagramCropModal
        isOpen={editorTarget === 'cover'}
        imageSrc={coverSourceUrl || activeCoverPreviewUrl}
        aspectRatio={16 / 9}
        isRoundMask={false}
        title="تنظیم کادر بنر بالای پروفایل"
        initialZoom={coverZoom}
        initialPan={coverPan}
        initialRotation={0}
        initialFlipH={false}
        onCancel={() => setEditorTarget(null)}
        onApply={async (next) => {
          setCoverZoom(next.zoom);
          setCoverPan(next.pan);
          const baseSrc = coverSourceUrl || activeCoverPreviewUrl;
          await commitPositionedCover(baseSrc, next.zoom, next.pan, 0, false);
          setEditorTarget(null);
        }}
      />
    </div>
  );
};

export interface GalleryPhotoItem {
  id: string;
  url: string;
  title: string;
  categoryLabel?: string;
}

interface GalleryUploaderGridProps {
  items: GalleryPhotoItem[];
  onAddPhoto: (photo: {
    url: string;
    title: string;
    categoryLabel: string;
  }) => void;
  onRemovePhoto: (id: string) => void;
  maxPhotos?: number;
  title?: string;
  subtitle?: string;
  defaultCategoryLabel?: string;
}

export const GalleryUploaderGrid: React.FC<GalleryUploaderGridProps> = ({
  items,
  onAddPhoto,
  onRemovePhoto,
  maxPhotos = 12,
  title = 'آلبوم تصاویر محیط سالن و نمونه‌کارهای واقعی',
  subtitle = 'تصاویر واقعی از محیط سالن، تجهیزات و نمونه‌کارهای خود اضافه کنید تا در صفحه پروفایل شما به مشتریان نمایش داده شود.',
  defaultCategoryLabel = 'محیط سالن و نمونه‌کار',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [captionInput, setCaptionInput] = useState('');
  const [categoryInput, setCategoryInput] = useState(defaultCategoryLabel);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []) as File[];
    if (files.length === 0) return;
    setError('');

    if (items.length >= maxPhotos) {
      setError(`حداکثر ${maxPhotos} تصویر در گالری قابل ثبت است.`);
      return;
    }

    setUploading(true);
    try {
      const remainingSlots = Math.max(0, maxPhotos - items.length);
      const targetFiles = files.slice(0, remainingSlots);
      for (let i = 0; i < targetFiles.length; i++) {
        const f = targetFiles[i];
        const dataUrl = await resizeImageFileToDataUrl(f, 1280, 0.85);
        const cleanTitle =
          captionInput.trim() ||
          f.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ') ||
          `نمونه‌کار شماره ${items.length + i + 1}`;
        onAddPhoto({
          url: dataUrl,
          title: cleanTitle,
          categoryLabel: categoryInput.trim() || defaultCategoryLabel,
        });
      }
      setCaptionInput('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در آپلود تصویر نمونه‌کار.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#061138] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#0057FF]" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#E0ECFF] text-[#0057FF] text-xs font-extrabold tabular-nums">
          {items.length} / {maxPhotos} تصویر
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        <div className="sm:col-span-5">
          <label className="block text-[11px] font-bold text-[#334155] mb-1">
            عنوان نمونه‌کار یا بخش سالن (اختیاری)
          </label>
          <input
            type="text"
            value={captionInput}
            onChange={(e) => setCaptionInput(e.target.value)}
            placeholder="مثلاً: لایت و بالیاژ مو / فضای VIP سالن"
            className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs text-[#061138] focus:outline-none focus:border-[#0057FF]"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[#334155] mb-1">
            دسته‌بندی تصویر
          </label>
          <select
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold text-[#061138] focus:outline-none focus:border-[#0057FF]"
          >
            <option value="محیط سالن و دکوراسیون">محیط سالن و دکوراسیون</option>
            <option value="نمونه‌کار رنگ و لایت">نمونه‌کار رنگ و لایت</option>
            <option value="نمونه‌کار ناخن و طراحی">نمونه‌کار ناخن و طراحی</option>
            <option value="نمونه‌کار مژه و ابرو">نمونه‌کار مژه و ابرو</option>
            <option value="نمونه‌کار میکاپ و شینیون">
              نمونه‌کار میکاپ و شینیون
            </option>
            <option value="نمونه‌کار فیشیال و پوست">
              نمونه‌کار فیشیال و پوست
            </option>
            <option value="ماساژ و مراقبت بدن">ماساژ و مراقبت بدن</option>
            <option value="نمونه‌کار لیزر موهای زائد">
              نمونه‌کار لیزر موهای زائد
            </option>
            <option value="نمونه‌کار اصلاح و فید مردانه">
              نمونه‌کار اصلاح و فید مردانه
            </option>
          </select>
        </div>
        <div className="sm:col-span-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleSelectFiles}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || items.length >= maxPhotos}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <ImagePlus className="w-4 h-4" />
            <span>
              {uploading
                ? 'در حال بارگذاری...'
                : 'انتخاب و افزودن عکس به گالری'}
            </span>
          </button>
        </div>
      </div>

      {error ? (
        <p className="text-xs font-bold text-[#EF4444]">{error}</p>
      ) : null}

      {items.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[#CBD5E1] hover:border-[#0057FF] rounded-2xl p-6 text-center cursor-pointer transition-colors bg-white/70"
        >
          <ImagePlus className="w-8 h-8 text-[#0057FF] mx-auto mb-2" />
          <p className="text-xs font-extrabold text-[#061138]">
            هنوز تصویری از محیط سالن یا نمونه‌کارها اضافه نکرده‌اید
          </p>
          <p className="text-[11px] text-[#64748B] mt-1">
            کلیک کنید و عکس‌های سالن یا نمونه‌کارهای خود را از گالری گوشی انتخاب
            کنید
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="group relative rounded-2xl overflow-hidden border border-[#CBD5E1] bg-white shadow-xs"
            >
              <div className="aspect-video w-full bg-[#E2E8F0] overflow-hidden">
                <img
                  src={item.url}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-2.5 flex items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#061138] truncate">
                    {item.title}
                  </p>
                  {item.categoryLabel ? (
                    <span className="text-[10px] text-[#64748B] block truncate">
                      {item.categoryLabel}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => onRemovePhoto(item.id)}
                  title="حذف تصویر"
                  className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
