import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Search,
  Star,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Images,
} from 'lucide-react';
import {
  fetchAdminPhotos,
  updatePublishedPhoto,
  deletePhotoSubmission,
} from '../../services/photoService';
import { fetchAlbums } from '../../services/albumService';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import { SUBMISSION_STATUS } from '../../config/constants';
import { formatDisplayDate } from '../../utils/imageUtils';

export default function AdminPublishedPhotosPage() {
  const [photos, setPhotos] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [albumFilter, setAlbumFilter] = useState('all');
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [busyId, setBusyId] = useState(null);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    caption: '',
    albumId: '',
    eventDate: '',
    allowDownload: true,
    isFeatured: false,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [approved, albumList] = await Promise.all([
        fetchAdminPhotos(SUBMISSION_STATUS.APPROVED, 200),
        fetchAlbums().catch(() => []),
      ]);
      setPhotos(approved);
      setAlbums(albumList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return photos.filter((p) => {
      if (albumFilter !== 'all' && p.albumId !== albumFilter) return false;
      if (!q) return true;
      return `${p.title} ${p.caption} ${p.albumTitle} ${p.submittedByName}`
        .toLowerCase()
        .includes(q);
    });
  }, [photos, search, albumFilter]);

  const openEdit = (photo) => {
    setEditTarget(photo);
    setEditForm({
      title: photo.title || '',
      caption: photo.caption || '',
      albumId: photo.albumId || '',
      eventDate: photo.eventDate || '',
      allowDownload: photo.allowDownload !== false,
      isFeatured: Boolean(photo.isFeatured),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusyId(editTarget.id);
    setBanner({ type: '', text: '' });
    try {
      await updatePublishedPhoto({ photoId: editTarget.id, ...editForm });
      setEditTarget(null);
      setBanner({ type: 'success', text: 'Published photograph updated.' });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not update photograph.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (photo) => {
    setBusyId(photo.id);
    try {
      await updatePublishedPhoto({ photoId: photo.id, isFeatured: !photo.isFeatured });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed updating featured state.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await deletePhotoSubmission(deleteTarget.id, 'Removed from published gallery');
      setDeleteTarget(null);
      setBanner({ type: 'success', text: 'Published photograph permanently removed.' });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not remove photograph.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-navy-900">Published Photographs</h2>
        <p className="mt-1 text-sm text-slate-600">
          Edit captions, reassign albums, curate Featured Memories, or remove published content.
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
          {banner.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search published photographs…"
            className="input-archive pl-10"
          />
        </div>
        <div className="sm:col-span-5">
          <select
            value={albumFilter}
            onChange={(e) => setAlbumFilter(e.target.value)}
            className="input-archive"
          >
            <option value="all">All Albums</option>
            {albums.map((a) => (
              <option key={a.albumId || a.id} value={a.albumId || a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((photo) => (
            <div key={photo.id} className="card-archive flex flex-col overflow-hidden">
              <div className="relative aspect-[4/3] bg-slate-100">
                <img
                  src={photo.thumbnailUrl || photo.publishedUrl}
                  alt={photo.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  disabled={busyId === photo.id}
                  onClick={() => handleToggleFeatured(photo)}
                  title={photo.isFeatured ? 'Remove from Featured' : 'Feature on Homepage'}
                  className={`absolute right-2.5 top-2.5 rounded-full p-2 shadow-sm transition ${
                    photo.isFeatured
                      ? 'bg-amber-400 text-navy-950'
                      : 'bg-white/90 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Star className={`h-4 w-4 ${photo.isFeatured ? 'fill-current' : ''}`} />
                </button>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-royal-700">
                  {photo.albumTitle}
                </p>
                <h3 className="mt-1 font-serif text-base font-semibold text-navy-900 line-clamp-1">
                  {photo.title}
                </h3>
                <p className="mt-1 flex-1 text-xs text-slate-500 line-clamp-2">
                  {photo.caption || 'No caption'}
                </p>
                <p className="mt-2 text-[11px] text-slate-400">
                  By {photo.submittedByName} • {formatDisplayDate(photo.approvedAt) || 'Approved'}
                </p>
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(photo)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(photo)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Images}
          title="No Published Photographs Found"
          description="Approved photographs will appear here for ongoing curation and management."
        />
      )}

      {/* Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-navy-900">Edit Published Photo</h3>
              <button type="button" onClick={() => setEditTarget(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={editForm.title}
                  onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Album</label>
                <select
                  value={editForm.albumId}
                  onChange={(e) => setEditForm((f) => ({ ...f, albumId: e.target.value }))}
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
                  value={editForm.caption}
                  onChange={(e) => setEditForm((f) => ({ ...f, caption: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Event Date</label>
                <input
                  type="date"
                  value={editForm.eventDate}
                  onChange={(e) => setEditForm((f) => ({ ...f, eventDate: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div className="flex flex-wrap gap-5 text-xs text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editForm.allowDownload}
                    onChange={(e) => setEditForm((f) => ({ ...f, allowDownload: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-royal-800"
                  />
                  <span>Allow public download</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editForm.isFeatured}
                    onChange={(e) => setEditForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-royal-800"
                  />
                  <span>Featured on Homepage</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditTarget(null)} className="btn-secondary py-2">
                  Cancel
                </button>
                <button type="submit" disabled={busyId === editTarget.id} className="btn-primary py-2">
                  {busyId === editTarget.id ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Published Photograph?"
        message={`This permanently removes "${deleteTarget?.title || ''}" from the public gallery and deletes its image from Cloudinary.`}
        confirmLabel="Remove Photograph"
        variant="danger"
        loading={busyId === deleteTarget?.id}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
