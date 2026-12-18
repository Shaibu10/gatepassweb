import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'header' | 'sidebar' }> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'sidebar'
            ? 'w-full h-9 px-3 rounded-xl bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer'
            : 'h-9 px-3 rounded-lg border border-[#0B4C2A]/35 bg-[#D2F0DB] dark:bg-[#0D4E2B] text-[#042111] dark:text-[#D2F0DB] hover:bg-[#C1E9CE] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'sidebar'
              ? 'w-full h-9 px-3 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#F6F8F5] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer'
              : 'h-9 px-3 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4 text-[#151D17] dark:text-[#E2EAE4]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold font-display">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-[#424E45] dark:text-[#B8C4BB] space-y-2 list-decimal list-inside">
                <li>
                  Tap the <strong className="text-[#151D17] dark:text-[#E2EAE4]">Share</strong>{' '}
                  <Share className="w-3.5 h-3.5 inline mx-0.5" /> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-[#151D17] dark:text-[#E2EAE4]">Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-9 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-18 md:bottom-6 left-4 sm:left-6 z-50 inline-flex items-center gap-2 rounded-xl bg-[#7A4F00] text-white px-3.5 py-2 text-xs font-semibold shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached registry active</span>
    </div>
  );
};
