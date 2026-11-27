import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
} from 'lucide-react';
import {
  fetchAlbums,
  createAlbum,
  updateAlbum,
  reorderAlbums,
  deleteAlbum,
  uploadAlbumCover,
} from '../../services/albumService';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import { UPLOAD_CONFIG } from '../../config/constants';

const EMPTY_FORM = {
  albumId: '',
  title: '',
  description: '',
  category: 'Campus Life',
  yearRange: '2023',
  coverImage: '',
};

export default function AdminAlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orderDirty, setOrderDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [form, setForm] = useState(EMPTY_FORM);
  const [coverFile, setCoverFile] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignId, setReassignId] = useState('');

  const loadAlbums = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAlbums();
      setAlbums(list);
      setOrderDirty(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlbums();
  }, [loadAlbums]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setCoverFile(null);
    setModalMode('create');
  };

  const openEdit = (album) => {
    setForm({
      albumId: album.albumId || album.id,
      title: album.title || '',
      description: album.description || '',
      category: album.category || 'General',
      yearRange: album.yearRange || '2023',
      coverImage: album.coverImage || '',
    });
    setCoverFile(null);
    setModalMode('edit');
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      let coverUrl = form.coverImage || null;
      if (modalMode === 'create') {
        const res = await createAlbum({
          title: form.title,
          description: form.description,
          category: form.category,
          yearRange: form.yearRange,
          coverImage: coverUrl,
        });
        if (coverFile && res?.albumId) {
          coverUrl = await uploadAlbumCover(res.albumId, coverFile);
          await updateAlbum({ albumId: res.albumId, coverImage: coverUrl });
        }
        setBanner({ type: 'success', text: `Album "${form.title}" created.` });
      } else {
        if (coverFile) {
          coverUrl = await uploadAlbumCover(form.albumId, coverFile);
        }
        await updateAlbum({ ...form, coverImage: coverUrl });
        setBanner({ type: 'success', text: `Album "${form.title}" updated.` });
      }
      setModalMode(null);
      await loadAlbums();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save album.' });
    } finally {
      setBusy(false);
    }
  };

  const moveAlbum = (index, direction) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= albums.length) return;
    const copy = [...albums];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    setAlbums(copy);
    setOrderDirty(true);
  };

  const handleSaveOrder = async () => {
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      await reorderAlbums(albums.map((a) => a.albumId || a.id));
      setOrderDirty(false);
      setBanner({ type: 'success', text: 'Album display order saved.' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save order.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      await deleteAlbum(deleteTarget.albumId || deleteTarget.id, reassignId || null);
      setDeleteTarget(null);
      setReassignId('');
      setBanner({ type: 'success', text: `Album "${deleteTarget.title}" deleted.` });
      await loadAlbums();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not delete album.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-navy-900">Album Management</h2>
          <p className="mt-1 text-sm text-slate-600">
            Create new Batch 2023 albums, edit descriptions, update cover photos, and arrange order.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {orderDirty && (
            <button type="button" disabled={busy} onClick={handleSaveOrder} className="btn-secondary py-2 text-xs">
              <Save className="h-3.5 w-3.5" />
              <span>Save Order</span>
            </button>
          )}
          <button type="button" onClick={openCreate} className="btn-primary py-2 text-xs">
            <Plus className="h-4 w-4" />
            <span>New Album</span>
          </button>
        </div>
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

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : albums.length > 0 ? (
        <div className="space-y-3">
          {albums.map((album, idx) => (
            <div
              key={album.albumId || album.id}
              className="card-archive flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveAlbum(idx, -1)}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    aria-label="Move album up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === albums.length - 1}
                    onClick={() => moveAlbum(idx, 1)}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    aria-label="Move album down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                {album.coverImage ? (
                  <img
                    src={album.coverImage}
                    alt={album.title}
                    className="h-14 w-20 shrink-0 rounded-xl object-cover bg-slate-100"
                  />
                ) : (
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-royal-50 text-royal-700">
                    <FolderOpen className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg font-semibold text-navy-900">
                      {album.title}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {album.category}
                    </span>
                    <span className="text-xs text-slate-400">
                      {album.photoCount || 0} photos
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">{album.description}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(album)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(album);
                    const other = albums.find((a) => (a.albumId || a.id) !== (album.albumId || album.id));
                    setReassignId(other ? other.albumId || other.id : '');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FolderOpen}
          title="No Albums Created Yet"
          description="Create your first Batch 2023 album or run the seed script to populate all 9 initial categories."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Create Album
            </button>
          }
        />
      )}

      {/* Create / Edit Album Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-navy-900">
                {modalMode === 'create' ? 'Create New Album' : 'Edit Album'}
              </h3>
              <button type="button" onClick={() => setModalMode(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveModal} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Album Title</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g., Prom Night 2023"
                  className="input-archive mt-1"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Category</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="e.g., Events"
                    className="input-archive mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Year / Period</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.yearRange}
                    onChange={(e) => setForm((f) => ({ ...f, yearRange: e.target.value }))}
                    placeholder="e.g., 2022 – 2023"
                    className="input-archive mt-1"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="input-archive mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Cover Photograph (Optional)
                </label>
                <input
                  type="file"
                  accept={UPLOAD_CONFIG.acceptedExtensions}
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-royal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-royal-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalMode(null)} className="btn-secondary py-2">
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="btn-primary py-2">
                  {busy ? 'Saving…' : modalMode === 'create' ? 'Create Album' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Album Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title || ''}"?`}
        message="If this album contains photographs, they will be moved safely to the album you choose below."
        confirmLabel="Delete Album"
        variant="danger"
        loading={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      >
        {albums.length > 1 && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Reassign existing photos to:
            </label>
            <select
              value={reassignId}
              onChange={(e) => setReassignId(e.target.value)}
              className="input-archive mt-1"
            >
              {albums
                .filter((a) => (a.albumId || a.id) !== (deleteTarget?.albumId || deleteTarget?.id))
                .map((a) => (
                  <option key={a.albumId || a.id} value={a.albumId || a.id}>
                    {a.title}
                  </option>
                ))}
            </select>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
