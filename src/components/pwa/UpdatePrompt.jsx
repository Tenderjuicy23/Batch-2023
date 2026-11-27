import { RefreshCw, X, AlertCircle } from 'lucide-react';
import { usePwa } from '../../context/PwaContext';

export default function UpdatePrompt() {
  const { needRefresh, applyUpdate, dismissUpdate, isUploadInProgress } = usePwa();

  if (!needRefresh) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md lg:bottom-6 lg:left-6 lg:right-auto"
    >
      <div className="rounded-2xl border border-royal-700 bg-royal-950 p-4 text-white shadow-editorial">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-royal-800 text-royal-200">
              <RefreshCw className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">New App Version Ready</p>
              <p className="mt-0.5 text-xs leading-relaxed text-royal-200">
                {isUploadInProgress
                  ? 'Finish your current photo upload before updating.'
                  : 'Refresh safely to get the latest Batch 2023 improvements.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissUpdate}
            className="rounded-lg p-1 text-royal-300 hover:bg-royal-800 hover:text-white"
            aria-label="Dismiss update notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismissUpdate}
            className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-royal-200 hover:bg-royal-900"
          >
            Later
          </button>
          <button
            type="button"
            disabled={isUploadInProgress}
            onClick={applyUpdate}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-royal-950 shadow-sm transition hover:bg-royal-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploadInProgress ? (
              <>
                <AlertCircle className="h-3.5 w-3.5" />
                <span>Upload in Progress</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Update Now</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
