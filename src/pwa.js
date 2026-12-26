import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the Desk Racer service worker, wires up the in-app install button
 * (Chromium beforeinstallprompt + iOS Safari Add to Home Screen guide), and
 * toggles the non-intrusive offline indicator badge when connectivity changes.
 */
export function initPwa() {
  // Skip service worker registration during deterministic headless screenshots
  const isScreenshotMode = new URLSearchParams(window.location.search).get('screenshot') === '1';
  if (!isScreenshotMode && 'serviceWorker' in navigator) {
    try {
      registerSW({
        immediate: true,
        onRegisterError(err) {
          console.warn('Service worker registration skipped:', err);
        },
      });
    } catch (_err) {
      // Ignore registration failures in restricted sandbox iframes
    }
  }

  // Install Prompt UI elements
  const installBtnWelcome = document.getElementById('btn-pwa-install');
  const installBtnHud = document.getElementById('btn-pwa-install-hud');
  const iosModal = document.getElementById('pwa-ios-modal');
  const iosCloseBtn = document.getElementById('btn-pwa-ios-close');
  const offlineBanner = document.getElementById('pwa-offline-banner');

  const isRunningInstalled = () =>
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.navigator.standalone === true;

  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');

  /** @type {Event & { prompt?: () => Promise<void>, userChoice?: Promise<{ outcome: string }> } | null} */
  let deferredPrompt = null;

  const setInstallButtonsVisible = (visible, label = 'INSTALL APP') => {
    for (const btn of [installBtnWelcome, installBtnHud]) {
      if (!btn) continue;
      btn.classList.toggle('hidden', !visible);
      const labelEl = btn.querySelector('.pwa-install-label');
      if (labelEl) labelEl.textContent = label;
    }
  };

  const refreshInstallUi = () => {
    if (isRunningInstalled()) {
      setInstallButtonsVisible(false);
      return;
    }
    if (deferredPrompt) {
      setInstallButtonsVisible(true, 'INSTALL APP');
    } else if (isIOS) {
      setInstallButtonsVisible(true, 'INSTALL ON iOS');
    } else {
      setInstallButtonsVisible(false);
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt && typeof deferredPrompt.prompt === 'function') {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        deferredPrompt = null;
        setInstallButtonsVisible(false);
      }
      return;
    }
    if (isIOS && iosModal) {
      iosModal.classList.remove('hidden');
    }
  };

  for (const btn of [installBtnWelcome, installBtnHud]) {
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleInstallClick();
      });
    }
  }

  if (iosCloseBtn && iosModal) {
    iosCloseBtn.addEventListener('click', () => {
      iosModal.classList.add('hidden');
    });
    iosModal.addEventListener('click', (e) => {
      if (e.target === iosModal) iosModal.classList.add('hidden');
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    refreshInstallUi();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setInstallButtonsVisible(false);
  });

  // Connectivity / Offline Mode Indicator
  const updateOnlineUi = () => {
    if (!offlineBanner) return;
    offlineBanner.classList.toggle('hidden', navigator.onLine);
  };
  window.addEventListener('online', updateOnlineUi);
  window.addEventListener('offline', updateOnlineUi);

  refreshInstallUi();
  updateOnlineUi();
}
