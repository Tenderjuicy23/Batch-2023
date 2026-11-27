import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, XCircle, MessageSquareText, AlertCircle } from 'lucide-react';
import {
  fetchAllCorrectionRequests,
  resolveCorrectionRequest,
} from '../../services/photoService';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { formatDisplayDate } from '../../utils/imageUtils';

export default function AdminCorrectionsPage() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [responses, setResponses] = useState({});
  const [banner, setBanner] = useState({ type: '', text: '' });

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllCorrectionRequests(filter);
      setRequests(list);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleResolve = async (req, decision) => {
    setBusyId(req.id);
    setBanner({ type: '', text: '' });
    try {
      await resolveCorrectionRequest({
        requestId: req.id,
        decision,
        adminResponse: responses[req.id] || '',
      });
      setBanner({
        type: 'success',
        text:
          decision === 'applied'
            ? 'Correction applied to the published photograph.'
            : 'Correction request dismissed.',
      });
      await loadRequests();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not resolve request.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-navy-900">Correction Requests</h2>
        <p className="mt-1 text-sm text-slate-600">
          Review caption, title, or album correction requests submitted by batchmates for their
          published photos.
        </p>
      </div>

      {banner.text && (
        <div
          className={`flex items-center gap-2 rounded-2xl border p-4 text-sm ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {banner.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="flex gap-2">
        {['open', 'applied', 'dismissed', 'all'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
              filter === s
                ? 'bg-royal-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : requests.length > 0 ? (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="card-archive p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={req.status} />
                  <span className="text-xs text-slate-500">
                    Requested by <strong className="text-navy-900">{req.requestedByName}</strong> •{' '}
                    {formatDisplayDate(req.createdAt)}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-400">Photo: {req.photoId}</span>
              </div>

              <p className="mt-3 text-sm font-medium text-navy-900">{req.note}</p>

              <div className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-3">
                <div>
                  <span className="font-semibold text-slate-400">Suggested Title:</span>
                  <p className="mt-0.5">{req.suggestedTitle || '—'}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-400">Suggested Album:</span>
                  <p className="mt-0.5">{req.suggestedAlbumId || '—'}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-400">Suggested Caption:</span>
                  <p className="mt-0.5">{req.suggestedCaption || '—'}</p>
                </div>
              </div>

              {req.status === 'open' ? (
                <div className="mt-4 space-y-3">
                  <input
                    type="text"
                    value={responses[req.id] || ''}
                    onChange={(e) => setResponses((r) => ({ ...r, [req.id]: e.target.value }))}
                    placeholder="Optional response note to contributor…"
                    className="input-archive"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleResolve(req, 'applied')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Apply Changes
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleResolve(req, 'dismissed')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Dismiss
                    </button>
                  </div>
                </div>
              ) : (
                req.adminResponse && (
                  <p className="mt-3 text-xs text-slate-500">
                    Admin response: <strong className="text-slate-700">{req.adminResponse}</strong>
                  </p>
                )
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={MessageSquareText}
          title="No Correction Requests"
          description="Contributor correction requests for published photos will appear here."
        />
      )}
    </div>
  );
}
