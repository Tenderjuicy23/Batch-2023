import { Download, Share, PlusSquare, CheckCircle2, X, Smartphone } from 'lucide-react';
import { usePwa } from '../../context/PwaContext';

export default function InstallAppPrompt() {
  const {
    canInstallNatively,
    isStandalone,
    installDismissed,
    promptInstall,
    dismissInstallPrompt,
    iosGuideOpen,
    closeIosGuide,
  } = usePwa();

  return (
    <>
      {/* Subtle Install App Banner (Android & Supported Desktop Browsers) */}
      {!isStandalone && canInstallNatively && !installDismissed && (
        <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md lg:bottom-6 lg:left-auto lg:right-6">
          <div className="flex items-center gap-3.5 rounded-2xl border border-royal-200 bg-white p-4 shadow-editorial">
            <img
              src="/icons/icon-192.png"
              alt="Batch 2023 App Icon"
              className="h-12 w-12 shrink-0 rounded-xl shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <p className="font-serif text-sm font-bold text-navy-900">
                Install Batch 2023 App
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Add to your home screen for faster access &amp; offline memories.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={promptInstall}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-royal-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-royal-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install</span>
              </button>
              <button
                type="button"
                onClick={dismissInstallPrompt}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Dismiss install prompt"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS / iPadOS Safari Add-to-Home-Screen Guide Modal */}
      {iosGuideOpen && !isStandalone && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => closeIosGuide(true)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-editorial"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/apple-touch-icon.png"
                  alt="Batch 2023 App Icon"
                  className="h-12 w-12 rounded-2xl shadow-sm"
                />
                <div>
                  <h3 id="ios-install-title" className="font-serif text-xl font-bold text-navy-900">
                    Install on iPhone or iPad
                  </h3>
                  <p className="text-xs text-slate-500">Batch 2023 — Our Memories</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeIosGuide(true)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Close installation guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-3.5 text-sm text-slate-700">
              <li className="flex items-start gap-3 rounded-2xl bg-archive-bg p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
                  1
                </span>
                <div className="pt-0.5">
                  <strong className="text-navy-900">Open this website in Safari</strong>
                  <p className="text-xs text-slate-500">
                    iOS requires Safari to add apps to your Home Screen.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-2xl bg-archive-bg p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
                  2
                </span>
                <div className="pt-0.5">
                  <strong className="inline-flex items-center gap-1.5 text-navy-900">
                    Tap the Share button <Share className="h-4 w-4 text-royal-700" />
                  </strong>
                  <p className="text-xs text-slate-500">
                    Located at the bottom bar on iPhone or top bar on iPad.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-2xl bg-archive-bg p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
                  3
                </span>
                <div className="pt-0.5">
                  <strong className="inline-flex items-center gap-1.5 text-navy-900">
                    Select Add to Home Screen <PlusSquare className="h-4 w-4 text-royal-700" />
                  </strong>
                  <p className="text-xs text-slate-500">
                    Scroll down in the Share sheet to find it.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-2xl bg-archive-bg p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
                  4
                </span>
                <div className="pt-0.5">
                  <strong className="inline-flex items-center gap-1.5 text-navy-900">
                    Tap Add to confirm <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </strong>
                  <p className="text-xs text-slate-500">
                    Launch Batch 2023 directly from your Home Screen like a native app.
                  </p>
                </div>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => closeIosGuide(true)}
              className="btn-primary mt-6 w-full justify-center"
            >
              <Smartphone className="h-4 w-4" />
              <span>Got It</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
