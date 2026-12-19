import React, { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { MaterialIcon } from './MaterialIcon';

export const PWAInstallButton: React.FC = () => {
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
        className="inline-flex items-center gap-1.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-label-md font-label text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors min-h-[36px] cursor-pointer shadow-xs"
        title="Install App"
      >
        <MaterialIcon name="download" size="sm" className="text-light-primary dark:text-dark-primary" />
        <span className="hidden sm:inline">Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container px-2.5 py-1.5 text-label-md font-label text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors min-h-[36px] cursor-pointer"
        >
          <MaterialIcon name="install_mobile" size="sm" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-sm rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-lg">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Install on iPhone or iPad
              </h3>
              <p className="mt-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                1. Tap the <strong className="text-light-on-surface dark:text-dark-on-surface">Share</strong> button in your Safari browser toolbar.<br />
                2. Scroll down the menu and tap <strong className="text-light-on-surface dark:text-dark-on-surface">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-light-primary dark:bg-dark-primary-container py-2.5 font-label text-label-md text-light-on-primary dark:text-dark-on-primary-container hover:opacity-90 transition-opacity cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
