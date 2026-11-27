import { useState } from 'react';
import { Info, X } from 'lucide-react';
import { isFirebaseConfigured } from '../../services/firebase';

export default function SetupBanner() {
  const [dismissed, setDismissed] = useState(false);

  if (isFirebaseConfigured || dismissed) {
    return null;
  }

  return (
    <div className="border-b border-royal-200 bg-royal-50 px-4 py-2.5 text-royal-950">
      <div className="container-archive flex items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-royal-700" />
          <p>
            <strong>Firebase configuration required:</strong> Copy{' '}
            <code className="rounded bg-royal-100 px-1.5 py-0.5 font-mono text-xs">.env.example</code>{' '}
            to <code className="rounded bg-royal-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{' '}
            with your Firebase project credentials (or connect the Firebase Emulator Suite) to load live albums and memories.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded p-1 text-royal-700 hover:bg-royal-100"
          aria-label="Dismiss setup banner"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
