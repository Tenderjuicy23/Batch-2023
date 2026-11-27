import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { registerSW } from 'virtual:pwa-register';

const PwaContext = createContext(null);

const DISMISS_INSTALL_KEY = 'sjski_b23_install_dismissed_v1';
const DISMISS_IOS_KEY = 'sjski_b23_ios_guide_dismissed_v1';

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.navigator?.standalone === true
  );
}

function detectIosSafari() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

export function PwaProvider({ children }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [justReconnected, setJustReconnected] = useState(false);

  const [isStandalone, setIsStandalone] = useState(detectStandalone);
  const [isIosSafari] = useState(detectIosSafari);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_INSTALL_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [isUploadInProgress, setUploadInProgress] = useState(false);
  const updateSwRef = useRef(null);

  // 1. Online / Offline listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      setTimeout(() => setJustReconnected(false), 3500);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 2. Install prompt & standalone mode listeners
  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayChange = () => setIsStandalone(detectStandalone());
    media?.addEventListener?.('change', onDisplayChange);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setIosGuideOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      media?.removeEventListener?.('change', onDisplayChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // 3. Single unified Service Worker registration (production builds only)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
        setUpdateDismissed(false);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        // Periodically check for updates every 30 minutes
        setInterval(() => {
          if (navigator.onLine) {
            registration.update().catch(() => {});
          }
        }, 30 * 60 * 1000);
      },
    });

    updateSwRef.current = updateSW;
  }, []);

  const promptInstall = useCallback(async () => {
    if (isStandalone) return { outcome: 'already-installed' };
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const result = await deferredPrompt.userChoice;
      if (result?.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return result;
    }
    if (isIosSafari) {
      setIosGuideOpen(true);
      return { outcome: 'ios-guide' };
    }
    return { outcome: 'unavailable' };
  }, [deferredPrompt, isIosSafari, isStandalone]);

  const dismissInstallPrompt = useCallback(() => {
    setInstallDismissed(true);
    try {
      localStorage.setItem(DISMISS_INSTALL_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  const closeIosGuide = useCallback((remember = true) => {
    setIosGuideOpen(false);
    if (remember) {
      try {
        localStorage.setItem(DISMISS_IOS_KEY, 'true');
      } catch {
        // ignore
      }
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    if (isUploadInProgress) return false;
    if (updateSwRef.current) {
      await updateSwRef.current(true);
    } else {
      window.location.reload();
    }
    return true;
  }, [isUploadInProgress]);

  const dismissUpdate = useCallback(() => {
    setUpdateDismissed(true);
  }, []);

  const canShowInstallButton = !isStandalone && (Boolean(deferredPrompt) || isIosSafari);

  const value = useMemo(
    () => ({
      isOnline,
      justReconnected,
      isStandalone,
      isIosSafari,
      canInstallNatively: Boolean(deferredPrompt) && !isStandalone,
      canShowInstallButton,
      installDismissed,
      iosGuideOpen,
      setIosGuideOpen,
      closeIosGuide,
      promptInstall,
      dismissInstallPrompt,
      needRefresh: needRefresh && !updateDismissed,
      applyUpdate,
      dismissUpdate,
      isUploadInProgress,
      setUploadInProgress,
    }),
    [
      isOnline,
      justReconnected,
      isStandalone,
      isIosSafari,
      deferredPrompt,
      canShowInstallButton,
      installDismissed,
      iosGuideOpen,
      closeIosGuide,
      promptInstall,
      dismissInstallPrompt,
      needRefresh,
      updateDismissed,
      applyUpdate,
      dismissUpdate,
      isUploadInProgress,
    ]
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa() {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    throw new Error('usePwa must be used inside a PwaProvider.');
  }
  return ctx;
}
