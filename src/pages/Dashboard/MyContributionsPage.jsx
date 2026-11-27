import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  RefreshCw,
  Edit3,
  ExternalLink,
  AlertCircle,
  Camera,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchUserSubmissions,
  fetchUserCorrectionRequests,
  getPendingPreviewUrl,
  resubmitRejectedPhoto,
  createCorrectionRequest,
} from '../../services/photoService';
import { fetchAlbums } from '../../services/albumService';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { SUBMISSION_STATUS } from '../../config/constants';
import { formatDisplayDate } from '../../utils/imageUtils';

function SubmissionThumbnail({ photo }) {
  const [url, setUrl] = useState(photo.thumbnailUrl || photo.publishedUrl || null);

  useEffect(() => {
    if (photo.thumbnailUrl || photo.publishedUrl) {
      setUrl(photo.thumbnailUrl || photo.publishedUrl);
      return;
    }
    if (photo.pendingStoragePath) {
      let active = true;
      getPendingPreviewUrl(photo.pendingStoragePath).then((resolved) => {
        if (active) setUrl(resolved);
      });
      return () => {
        active = false;
      };
    }
  }, [photo.thumbnailUrl, photo.publishedUrl, photo.pendingStoragePath]);

  return url ? (
    <img src={url} alt={photo.title} className="h-24 w-28 shrink-0 rounded-xl object-cover bg-slate-100" />
  ) : (
    <div className="flex h-24 w-28 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
      <Camera className="h-6 w-6" />
    </div>
  );
}

export default function MyContributionsPage() {
  const { firebaseUser, profile, isApproved } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Resubmit modal state
  const [resubmitTarget, setResubmitTarget] = useState(null);
  const [resubmitForm, setResubmitForm] = useState({ title: '', caption: '', albumId: '', eventDate: '' });
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // Correction modal state
  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [correctionForm, setCorrectionForm] = useState({
    suggestedTitle: '',
    suggestedCaption: '',
    suggestedAlbumId: '',
    note: '',
  });

  const loadData = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    setLoading(true);
    try {
      const [subs, corrs, albumList] = await Promise.all([
        fetchUserSubmissions(firebaseUser.uid, statusFilter),
        fetchUserCorrectionRequests(firebaseUser.uid).catch(() => []),
        fetchAlbums().catch(() => []),
      ]);
      setSubmissions(subs);
      setCorrections(corrs);
      setAlbums(albumList);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openResubmit = (photo) => {
    setActionError('');
    setResubmitTarget(photo);
    setResubmitForm({
      title: photo.title || '',
      caption: photo.caption || '',
      albumId: photo.albumId || '',
      eventDate: photo.eventDate || '',
    });
  };

  const handleResubmitSubmit = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setActionError('');
    try {
      await resubmitRejectedPhoto({
        photoId: resubmitTarget.id,
        ...resubmitForm,
      });
      setResubmitTarget(null);
      setFeedback('Photograph corrected and resubmitted for administrator review.');
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Could not resubmit photograph.');
    } finally {
      setActionLoading(false);
    }
  };

  const openCorrection = (photo) => {
    setActionError('');
    setCorrectionTarget(photo);
    setCorrectionForm({
      suggestedTitle: photo.title || '',
      suggestedCaption: photo.caption || '',
      suggestedAlbumId: photo.albumId || '',
      note: '',
    });
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setActionError('');
    try {
      await createCorrectionRequest({
        photoId: correctionTarget.id,
        userProfile: profile,
        ...correctionForm,
      });
      setCorrectionTarget(null);
      setFeedback('Your correction request has been sent to the administrators.');
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Could not submit correction request.');
    } finally {
      setActionLoading(false);
    }
  };

  const tabs = [
    { key: 'all', label: 'All Submissions' },
    { key: SUBMISSION_STATUS.PENDING, label: 'Pending Review' },
    { key: SUBMISSION_STATUS.APPROVED, label: 'Approved' },
    { key: SUBMISSION_STATUS.REJECTED, label: 'Rejected' },
  ];

  return (
    <div className="container-archive py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-royal-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="mt-3 font-serif text-3xl font-bold text-navy-900 sm:text-4xl">
            My Contributions
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Track the moderation status of every photograph you submitted to Batch 2023.
          </p>
        </div>

        {isApproved && (
          <Link to="/dashboard/upload" className="btn-primary">
            <Upload className="h-4 w-4" />
            <span>Submit More Photos</span>
          </Link>
        )}
      </div>

      {feedback && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback('')} className="text-emerald-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="mt-7 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.key
                ? 'bg-royal-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Submission List */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : submissions.length > 0 ? (
          submissions.map((photo) => (
            <div
              key={photo.id}
              className="card-archive flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <SubmissionThumbnail photo={photo} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={photo.submissionStatus} />
                    <span className="text-xs font-medium text-royal-700">{photo.albumTitle}</span>
                    {photo.eventDate && (
                      <span className="text-xs text-slate-400">
                        • {formatDisplayDate(photo.eventDate)}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-semibold text-navy-900">
                    {photo.title}
                  </h3>
                  {photo.caption && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 line-clamp-2">
                      {photo.caption}
                    </p>
                  )}
                  {photo.submissionStatus === SUBMISSION_STATUS.REJECTED && photo.rejectionReason && (
                    <div className="mt-2 inline-flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        <strong>Admin note:</strong> {photo.rejectionReason}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {photo.submissionStatus === SUBMISSION_STATUS.APPROVED && (
                  <>
                    <Link
                      to={`/memories?photo=${encodeURIComponent(photo.id)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>View Live</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => openCorrection(photo)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-3.5 py-2 text-xs font-semibold text-royal-900 hover:bg-royal-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Request Correction</span>
                    </button>
                  </>
                )}

                {photo.submissionStatus === SUBMISSION_STATUS.REJECTED && photo.pendingStoragePath && (
                  <button
                    type="button"
                    onClick={() => openResubmit(photo)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-royal-900 px-4 py-2 text-xs font-semibold text-white hover:bg-royal-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Correct &amp; Resubmit</span>
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <EmptyState
            icon={Camera}
            title="No Submissions Found"
            description="No photographs match this status filter yet."
            action={
              isApproved && (
                <Link to="/dashboard/upload" className="btn-primary">
                  <Upload className="h-4 w-4" />
                  <span>Upload a Photograph</span>
                </Link>
              )
            }
          />
        )}
      </div>

      {/* Correction Requests History */}
      {corrections.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-2xl font-bold text-navy-900">
            My Correction Requests
          </h2>
          <div className="mt-4 space-y-3">
            {corrections.map((req) => (
              <div key={req.id} className="card-archive flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold text-navy-900">{req.note}</p>
                  {req.adminResponse && (
                    <p className="mt-1 text-xs text-slate-600">
                      Admin response: {req.adminResponse}
                    </p>
                  )}
                </div>
                <StatusBadge status={req.status} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Resubmit Rejected Photo Modal */}
      {resubmitTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-navy-900">
                Correct &amp; Resubmit Photograph
              </h3>
              <button type="button" onClick={() => setResubmitTarget(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            {resubmitTarget.rejectionReason && (
              <p className="mt-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
                <strong>Previous Rejection Reason:</strong> {resubmitTarget.rejectionReason}
              </p>
            )}
            {actionError && (
              <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{actionError}</p>
            )}
            <form onSubmit={handleResubmitSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Photo Title</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={resubmitForm.title}
                  onChange={(e) => setResubmitForm((f) => ({ ...f, title: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Album</label>
                <select
                  value={resubmitForm.albumId}
                  onChange={(e) => setResubmitForm((f) => ({ ...f, albumId: e.target.value }))}
                  className="input-archive mt-1"
                >
                  {albums.map((a) => (
                    <option key={a.albumId || a.id} value={a.albumId || a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Caption</label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={resubmitForm.caption}
                  onChange={(e) => setResubmitForm((f) => ({ ...f, caption: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Event Date</label>
                <input
                  type="date"
                  value={resubmitForm.eventDate}
                  onChange={(e) => setResubmitForm((f) => ({ ...f, eventDate: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResubmitTarget(null)}
                  className="btn-secondary py-2"
                >
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="btn-primary py-2">
                  {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Resubmit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Request Correction Modal */}
      {correctionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-navy-900">
                Request Correction
              </h3>
              <button type="button" onClick={() => setCorrectionTarget(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Suggest updates for your published photograph &ldquo;{correctionTarget.title}&rdquo;.
              An administrator will review and apply approved edits.
            </p>
            {actionError && (
              <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{actionError}</p>
            )}
            <form onSubmit={handleCorrectionSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Suggested Title</label>
                <input
                  type="text"
                  maxLength={140}
                  value={correctionForm.suggestedTitle}
                  onChange={(e) =>
                    setCorrectionForm((f) => ({ ...f, suggestedTitle: e.target.value }))
                  }
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Suggested Album</label>
                <select
                  value={correctionForm.suggestedAlbumId}
                  onChange={(e) =>
                    setCorrectionForm((f) => ({ ...f, suggestedAlbumId: e.target.value }))
                  }
                  className="input-archive mt-1"
                >
                  {albums.map((a) => (
                    <option key={a.albumId || a.id} value={a.albumId || a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Suggested Caption</label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={correctionForm.suggestedCaption}
                  onChange={(e) =>
                    setCorrectionForm((f) => ({ ...f, suggestedCaption: e.target.value }))
                  }
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Reason for Correction <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  maxLength={1000}
                  value={correctionForm.note}
                  onChange={(e) => setCorrectionForm((f) => ({ ...f, note: e.target.value }))}
                  placeholder="Describe what needs to be fixed (e.g., wrong date or typo in caption)…"
                  className="input-archive mt-1"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectionTarget(null)}
                  className="btn-secondary py-2"
                >
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="btn-primary py-2">
                  {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
