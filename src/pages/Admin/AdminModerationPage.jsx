import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  Edit3,
  Clock,
  X,
  Loader2,
  AlertCircle,
  Camera,
} from 'lucide-react';
import {
  fetchAdminPhotos,
  getPendingPreviewUrl,
  approvePhotoSubmission,
  rejectPhotoSubmission,
  deletePhotoSubmission,
} from '../../services/photoService';
import { fetchAlbums } from '../../services/albumService';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import { SUBMISSION_STATUS } from '../../config/constants';
import { formatDisplayDate } from '../../utils/imageUtils';

function PendingPreviewThumb({ photo, onOpenPreview }) {
  const [url, setUrl] = useState(photo.thumbnailUrl || null);

  useEffect(() => {
    let active = true;
    if (photo.pendingStoragePath) {
      getPendingPreviewUrl(photo.pendingStoragePath).then((resolved) => {
        if (active) setUrl(resolved);
      });
    }
    return () => {
      active = false;
    };
  }, [photo.pendingStoragePath]);

  return (
    <button
      type="button"
      onClick={() => url && onOpenPreview({ photo, url })}
      className="group relative h-32 w-full overflow-hidden rounded-xl bg-slate-100 sm:w-44 shrink-0"
    >
      {url ? (
        <img
          src={url}
          alt={photo.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-slate-400">
          <Camera className="h-6 w-6" />
        </div>
      )}
      <span className="absolute inset-0 flex items-center justify-center bg-navy-950/40 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
        <Eye className="mr-1 h-4 w-4" /> Preview
      </span>
    </button>
  );
}

export default function AdminModerationPage() {
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Preview modal
  const [previewItem, setPreviewItem] = useState(null);

  // Edit & Approve modal
  const [approveModal, setApproveModal] = useState(null);
  const [approveEdits, setApproveEdits] = useState({
    title: '',
    caption: '',
    albumId: '',
    eventDate: '',
    allowDownload: true,
    isFeatured: false,
  });

  // Reject dialog
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const [pending, albumList] = await Promise.all([
        fetchAdminPhotos(SUBMISSION_STATUS.PENDING, 100),
        fetchAlbums().catch(() => []),
      ]);
      setPendingPhotos(pending);
      setAlbums(albumList);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to load moderation queue.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const openApproveModal = (photo) => {
    setApproveModal(photo);
    setApproveEdits({
      title: photo.title || '',
      caption: photo.caption || '',
      albumId: photo.albumId || albums[0]?.albumId || '',
      eventDate: photo.eventDate || '',
      allowDownload: photo.allowDownload !== false,
      isFeatured: false,
    });
  };

  const handleQuickApprove = async (photo, customEdits = {}) => {
    setBusyId(photo.id);
    setBanner({ type: '', text: '' });
    try {
      await approvePhotoSubmission(photo.id, customEdits);
      setApproveModal(null);
      setBanner({
        type: 'success',
        text: `"${customEdits.title || photo.title}" has been validated, optimized, and published to the public gallery.`,
      });
      await loadQueue();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.message || 'Failed to approve submission. It remains unpublished.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    if (rejectionReason.trim().length < 3) {
      setBanner({ type: 'error', text: 'Please enter a rejection reason (at least 3 characters).' });
      return;
    }
    setBusyId(rejectTarget.id);
    setBanner({ type: '', text: '' });
    try {
      await rejectPhotoSubmission(rejectTarget.id, rejectionReason.trim());
      setRejectTarget(null);
      setRejectionReason('');
      setBanner({ type: 'success', text: 'Submission rejected and contributor notified.' });
      await loadQueue();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not reject submission.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setBanner({ type: '', text: '' });
    try {
      await deletePhotoSubmission(deleteTarget.id, 'Removed during moderation');
      setDeleteTarget(null);
      setBanner({ type: 'success', text: 'Submission and pending file permanently deleted.' });
      await loadQueue();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not delete submission.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-navy-900">Photo Moderation Queue</h2>
          <p className="mt-1 text-sm text-slate-600">
            Review private batchmate uploads. Approving securely copies the image to public storage
            and generates optimized thumbnails on the server.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-xs font-bold text-amber-900">
          <Clock className="h-4 w-4" />
          {pendingPhotos.length} Pending Review
        </span>
      </div>

      {banner.text && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {banner.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : pendingPhotos.length > 0 ? (
        <div className="space-y-4">
          {pendingPhotos.map((photo) => {
            const isBusy = busyId === photo.id;
            return (
              <div key={photo.id} className="card-archive p-5">
                <div className="flex flex-col gap-5 sm:flex-row">
                  <PendingPreviewThumb photo={photo} onOpenPreview={setPreviewItem} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={photo.submissionStatus} />
                      <span className="rounded-full bg-royal-50 px-2.5 py-0.5 text-xs font-semibold text-royal-800">
                        {photo.albumTitle}
                      </span>
                      {photo.eventDate && (
                        <span className="text-xs text-slate-500">
                          Event: {formatDisplayDate(photo.eventDate)}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 font-serif text-xl font-semibold text-navy-900">
                      {photo.title}
                    </h3>

                    {photo.caption && (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {photo.caption}
                      </p>
                    )}

                    <p className="mt-2 text-xs text-slate-500">
                      Submitted by <strong className="text-navy-900">{photo.submittedByName}</strong>{' '}
                      on {formatDisplayDate(photo.createdAt) || 'recently'}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickApprove(photo)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Approve &amp; Publish</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openApproveModal(photo)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-4 py-2 text-xs font-semibold text-royal-900 hover:bg-royal-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit &amp; Approve</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(photo);
                          setRejectionReason('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(photo)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={CheckCircle2}
          title="Moderation Queue Is All Caught Up!"
          description="There are currently no pending photograph submissions waiting for review."
        />
      )}

      {/* High-Res Pending Preview Lightbox */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/90 p-4 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-navy-900 p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="absolute right-3 top-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={previewItem.url}
              alt={previewItem.photo.title}
              className="max-h-[75vh] w-auto rounded-xl object-contain"
            />
            <div className="mt-3">
              <p className="font-serif text-lg font-semibold">{previewItem.photo.title}</p>
              {previewItem.photo.caption && (
                <p className="mt-1 text-sm text-slate-300">{previewItem.photo.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit & Approve Modal */}
      {approveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-navy-900">Edit &amp; Approve Photo</h3>
              <button type="button" onClick={() => setApproveModal(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQuickApprove(approveModal, approveEdits);
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={approveEdits.title}
                  onChange={(e) => setApproveEdits((f) => ({ ...f, title: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Album</label>
                <select
                  value={approveEdits.albumId}
                  onChange={(e) => setApproveEdits((f) => ({ ...f, albumId: e.target.value }))}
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
                  value={approveEdits.caption}
                  onChange={(e) => setApproveEdits((f) => ({ ...f, caption: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Event Date</label>
                <input
                  type="date"
                  value={approveEdits.eventDate}
                  onChange={(e) => setApproveEdits((f) => ({ ...f, eventDate: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={approveEdits.allowDownload}
                    onChange={(e) =>
                      setApproveEdits((f) => ({ ...f, allowDownload: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-royal-800"
                  />
                  <span>Allow public download</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={approveEdits.isFeatured}
                    onChange={(e) =>
                      setApproveEdits((f) => ({ ...f, isFeatured: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-royal-800"
                  />
                  <span>Feature on Homepage</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setApproveModal(null)}
                  className="btn-secondary py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === approveModal.id}
                  className="btn-primary py-2"
                >
                  {busyId === approveModal.id ? 'Publishing…' : 'Save & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Dialog */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Photo Submission"
        message={`Provide a clear explanation for rejecting "${rejectTarget?.title || ''}". The contributor will see this note and can resubmit if appropriate.`}
        confirmLabel="Reject Submission"
        variant="primary"
        loading={busyId === rejectTarget?.id}
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleRejectConfirm}
      >
        <textarea
          rows={3}
          required
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          placeholder="e.g., Duplicate upload, blurry image, or needs a clearer caption…"
          className="input-archive"
        />
      </ConfirmDialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Submission Permanently?"
        message={`This permanently removes "${deleteTarget?.title || ''}" and its pending image file from storage. This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        variant="danger"
        loading={busyId === deleteTarget?.id}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
