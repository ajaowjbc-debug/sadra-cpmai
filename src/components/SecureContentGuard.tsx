import React, { useEffect, useState } from 'react';
import { EyeOff, ShieldCheck, ShieldAlert } from 'lucide-react';
import { isTauriDesktop } from '../utils/tauriDesktop';

interface SecureContentGuardProps {
  enabled: boolean;
  recipientLabel?: string;
}

/**
 * Multi-layer anti-copy, anti-print, and anti-screenshot protection shield for
 * the locked SADRA desktop viewer.
 *
 * Works alongside Tauri v2 OS-level `contentProtected` (`SetWindowDisplayAffinity`
 * on Windows / `NSWindow.sharingType = .none` on macOS) to also mask content on
 * window focus loss, clear PrintScreen attempts, and block copy/drag/print/DevTools.
 */
export const SecureContentGuard: React.FC<SecureContentGuardProps> = ({
  enabled,
  recipientLabel = 'شرکت صنعتی دریایی ایران (صدرا)',
}) => {
  const [isWindowFocused, setIsWindowFocused] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hasFocus() : true
  );
  const [captureAlertUntil, setCaptureAlertUntil] = useState<number>(0);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [securityBanner, setSecurityBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('secure-viewer-locked');
      document.body.classList.remove('secure-viewer-locked');
      return;
    }

    document.documentElement.classList.add('secure-viewer-locked');
    document.body.classList.add('secure-viewer-locked');

    const notifyBlocked = (msg: string, maskMs = 0) => {
      setSecurityBanner(msg);
      if (maskMs > 0) {
        const until = Date.now() + maskMs;
        setCaptureAlertUntil(until);
        setNowTs(Date.now());
      }
    };

    // Reinforce native Tauri window content protection from JS runtime
    let unlistenFocus: (() => void) | undefined;
    if (isTauriDesktop()) {
      (async () => {
        try {
          const { getCurrentWebviewWindow } = await import(
            '@tauri-apps/api/webviewWindow'
          );
          const win = getCurrentWebviewWindow();
          await win.setContentProtected(true);
        } catch {
          // Rust startup already enforces set_content_protected(true)
        }
        try {
          const { listen } = await import('@tauri-apps/api/event');
          unlistenFocus = await listen<boolean>(
            'secure-focus-changed',
            (event) => {
              setIsWindowFocused(Boolean(event.payload));
            }
          );
        } catch {
          // Browser focus listeners remain active as fallback
        }
      })();
    }

    const handleFocus = () => setIsWindowFocused(true);
    const handleBlur = () => setIsWindowFocused(false);
    const handleVisibility = () => {
      setIsWindowFocused(!document.hidden && document.hasFocus());
    };

    const preventAction = (e: Event, label?: string) => {
      e.preventDefault();
      e.stopPropagation();
      if (label) notifyBlocked(label);
    };

    const handleCopy = (e: ClipboardEvent) =>
      preventAction(e, 'کپی یا برش متن در نسخه محافظت‌شده غیرفعال است.');
    const handleContextMenu = (e: MouseEvent) =>
      preventAction(e, 'منوی کلیک راست در نسخه امن غیرفعال شده است.');
    const handleSelectStart = (e: Event) => {
      e.preventDefault();
    };
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };
    const handleBeforePrint = (e: Event) =>
      preventAction(e, 'چاپ یا خروجی صفحه در این نسخه غیرمجاز است.', 2000);

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = (e.key || '').toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // PrintScreen / Snipping / macOS capture shortcuts
      if (
        key === 'printscreen' ||
        (ctrlOrMeta && e.shiftKey && ['s', '3', '4', '5'].includes(key)) ||
        (e.metaKey && e.shiftKey && key === 's')
      ) {
        e.preventDefault();
        e.stopPropagation();
        try {
          navigator.clipboard?.writeText('');
        } catch {
          // Ignore clipboard write rejection
        }
        notifyBlocked(
          'اسکرین‌شات و تصویربرداری از صفحه در سطح سیستم‌عامل مسدود است.',
          3500
        );
        return;
      }

      // DevTools & source inspection shortcuts
      if (
        key === 'f12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k', 'm'].includes(key)) ||
        (ctrlOrMeta && key === 'u')
      ) {
        e.preventDefault();
        e.stopPropagation();
        notifyBlocked('ابزارهای بازرسی و توسعه‌دهنده غیرفعال هستند.');
        return;
      }

      // Copy / Cut / Select All / Save / Print shortcuts
      if (ctrlOrMeta && ['c', 'x', 'a', 's', 'p'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        notifyBlocked('کپی، ذخیره یا چاپ محتوا در نسخه امن غیرفعال است.');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if ((e.key || '').toLowerCase() === 'printscreen') {
        e.preventDefault();
        try {
          navigator.clipboard?.writeText('');
        } catch {
          // Ignore
        }
        notifyBlocked(
          'اسکرین‌شات و تصویربرداری از صفحه در سطح سیستم‌عامل مسدود است.',
          3500
        );
      }
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('copy', handleCopy, true);
    document.addEventListener('cut', handleCopy, true);
    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('selectstart', handleSelectStart, true);
    document.addEventListener('dragstart', handleDragStart, true);
    window.addEventListener('beforeprint', handleBeforePrint, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);

    return () => {
      document.documentElement.classList.remove('secure-viewer-locked');
      document.body.classList.remove('secure-viewer-locked');
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('copy', handleCopy, true);
      document.removeEventListener('cut', handleCopy, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('selectstart', handleSelectStart, true);
      document.removeEventListener('dragstart', handleDragStart, true);
      window.removeEventListener('beforeprint', handleBeforePrint, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      if (unlistenFocus) unlistenFocus();
    };
  }, [enabled]);

  useEffect(() => {
    if (!securityBanner) return;
    const t = setTimeout(() => setSecurityBanner(null), 2600);
    return () => clearTimeout(t);
  }, [securityBanner]);

  useEffect(() => {
    if (captureAlertUntil <= Date.now()) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNowTs(current);
      if (current >= captureAlertUntil) {
        clearInterval(interval);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [captureAlertUntil]);

  if (!enabled) return null;

  const isCaptureMasked = nowTs < captureAlertUntil;
  const shouldCurtainCover = !isWindowFocused || isCaptureMasked;

  return (
    <>
      {/* Subtle diagonal recipient watermark to deter off-screen camera photos */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none opacity-[0.045]"
      >
        <div className="w-[200%] h-[200%] -translate-x-1/4 -translate-y-1/4 -rotate-24 grid grid-cols-4 gap-16 items-center justify-items-center">
          {Array.from({ length: 24 }).map((_, idx) => (
            <div
              key={idx}
              className="text-center font-black text-[#0B253A] text-sm tracking-wide whitespace-nowrap"
            >
              محرمانه · {recipientLabel} · مشاوران مدیریت اوج
            </div>
          ))}
        </div>
      </div>

      {/* Transient notification toast when a blocked action is attempted */}
      {securityBanner && (
        <div
          dir="rtl"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-xl bg-[#071928]/95 text-amber-200 border border-amber-400/50 shadow-2xl flex items-center gap-2 text-xs font-bold select-none pointer-events-none"
        >
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{securityBanner}</span>
        </div>
      )}

      {/* Privacy Curtain when window loses focus or PrintScreen shortcut is triggered */}
      {shouldCurtainCover && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[110] bg-[#061523]/96 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center select-none"
        >
          <div className="max-w-md w-full rounded-3xl bg-[#0B253A] border border-cyan-400/35 p-8 shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 mx-auto flex items-center justify-center">
              {isCaptureMasked ? (
                <ShieldAlert className="w-7 h-7 text-amber-400" />
              ) : (
                <EyeOff className="w-7 h-7" />
              )}
            </div>
            <h2 className="text-lg font-black text-white">
              {isCaptureMasked
                ? 'تصویربرداری از صفحه مسدود شد'
                : 'نمایش سند به‌صورت موقت مخفی شد'}
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              این نسخه از پروپوزال‌های{' '}
              <span className="text-cyan-300 font-bold">{recipientLabel}</span>{' '}
              دارای محافظت بومی سیستم‌عامل در برابر اسکرین‌شات، ضبط صفحه و کپی
              است. برای ادامه مطالعه، پنجره برنامه را فعال کنید.
            </p>
            <div className="pt-2 flex items-center justify-center gap-2 text-[11px] font-bold text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
              <span>محافظت سخت‌افزاری / سیستم‌عامل فعال است</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
