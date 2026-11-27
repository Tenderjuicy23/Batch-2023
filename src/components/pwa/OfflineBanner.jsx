import { WifiOff, Wifi } from 'lucide-react';
import { usePwa } from '../../context/PwaContext';

export default function OfflineBanner() {
  const { isOnline, justReconnected } = usePwa();

  if (isOnline && !justReconnected) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-b border-amber-300/60 bg-navy-900 px-4 py-2 text-amber-100"
      >
        <div className="container-archive flex items-center justify-center gap-2 text-center text-xs sm:text-sm">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            <strong>Offline Mode:</strong> Showing previously cached public albums &amp; approved
            thumbnails. Uploading requires an internet connection.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-emerald-900"
    >
      <div className="container-archive flex items-center justify-center gap-2 text-center text-xs font-medium sm:text-sm">
        <Wifi className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>You&rsquo;re back online — all Batch 2023 memories and uploads are available.</span>
      </div>
    </div>
  );
}
