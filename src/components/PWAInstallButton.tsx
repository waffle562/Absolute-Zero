import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'start';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isAndroid, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // Show in header when Chromium prompt is ready or on mobile (Android/iOS).
  // On Start Screen, only show if Chromium prompt is ready or on mobile so desktop stays uncluttered.
  if (!isInstallable && !isAndroid && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'start'
      ? 'min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700/90 hover:bg-emerald-600 active:scale-[0.98] border border-emerald-400/45 font-semibold text-sm text-white inline-flex items-center gap-2 transition-all'
      : 'min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-700/90 hover:bg-emerald-600 active:scale-[0.98] border border-emerald-400/45 text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all';

  const label = isInstallable
    ? 'Install App'
    : isAndroid
    ? 'Install on Android'
    : 'Install on iOS';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install | Zero |"
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-6 shadow-2xl text-slate-100">
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="font-display text-xl font-bold text-white">
                {isIOS ? 'Install on iPhone / iPad' : 'Install on Android'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-200 list-decimal pl-5 mb-5">
                <li>
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> to launch | Zero | full-screen, even offline.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-slate-200 list-decimal pl-5 mb-5">
                <li>
                  Open this link in <strong>Chrome</strong>, <strong>Edge</strong>, or{' '}
                  <strong>Samsung Internet</strong> on your Android device.
                </li>
                <li>
                  Tap the browser menu (<strong>⋮</strong>) and choose{' '}
                  <strong>Add to home screen</strong> or <strong>Install app</strong>.
                </li>
                <li>
                  Launch from your home screen for full-screen play. Duel and Same-Device modes also
                  work offline!
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
