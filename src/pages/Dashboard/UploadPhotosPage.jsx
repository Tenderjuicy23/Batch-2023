import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Camera,
  WifiOff,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Images,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { usePwa } from '../../context/PwaContext';
import { fetchAlbums } from '../../services/albumService';
import { submitPhotoForReview, checkDuplicateHash } from '../../services/photoService';
import { UPLOAD_CONFIG } from '../../config/constants';
import { validateImageFile, computeFileHash, formatFileSize } from '../../utils/imageUtils';

export default function UploadPhotosPage() {
  const { profile } = useAuth();
  const { settings } = useSiteSettings();
  const { isOnline, setUploadInProgress } = usePwa();

  const [albums, setAlbums] = useState([]);
  const [items, setItems] = useState([]);
  const [globalError, setGlobalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [allDone, setAllDone] = useState(false);

  useEffect(() => {
    fetchAlbums()
      .then(setAlbums)
      .catch(() => setAlbums([]));
  }, []);

  const defaultAlbumId = albums[0]?.albumId || albums[0]?.id || '';
  const defaultAllowDownload = settings?.downloadSettings?.defaultPhotoAllowDownload !== false;

  const handleFilesSelected = async (fileList) => {
    setGlobalError('');
    setAllDone(false);
    const selected = Array.from(fileList || []);
    if (selected.length === 0) return;

    if (items.length + selected.length > UPLOAD_CONFIG.maxBatchFiles) {
      setGlobalError(`You can queue up to ${UPLOAD_CONFIG.maxBatchFiles} photographs at a time.`);
      return;
    }

    const newEntries = [];
    for (const file of selected) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setGlobalError(check.error);
        continue;
      }

      const defaultTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120);
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      newEntries.push({
        id,
        file,
        previewUrl: URL.createObjectURL(file),
        title: defaultTitle,
        caption: '',
        albumId: defaultAlbumId,
        eventDate: '',
        allowDownload: defaultAllowDownload,
        progress: 0,
        status: 'ready', // ready | uploading | submitted | error
        error: null,
        isDuplicate: false,
      });
    }

    setItems((prev) => [...prev, ...newEntries]);

    // Asynchronous non-blocking duplicate detection via SHA-256 hash
    for (const entry of newEntries) {
      try {
        const hash = await computeFileHash(entry.file);
        if (hash) {
          const dup = await checkDuplicateHash(hash);
          if (dup?.isDuplicate) {
            setItems((prev) =>
              prev.map((it) => (it.id === entry.id ? { ...it, isDuplicate: true } : it))
            );
          }
        }
      } catch {
        // Ignore duplicate check failures gracefully
      }
    }
  };

  const updateItem = (id, patch) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((it) => it.id !== id);
    });
  };

  const handleSubmitAll = async (e) => {
    e.preventDefault();
    setGlobalError('');

    if (!isOnline) {
      setGlobalError(
        'An active internet connection is required to submit photographs. Your queued photos are kept safe on this page—please reconnect and try again.'
      );
      return;
    }

    const pendingItems = items.filter((it) => it.status === 'ready' || it.status === 'error');
    if (pendingItems.length === 0) return;

    // Validate all queued entries before starting
    for (const it of pendingItems) {
      if (!it.title.trim()) {
        setGlobalError('Please add a title to every queued photograph.');
        return;
      }
      if (!it.albumId) {
        setGlobalError('Please select an album for every queued photograph.');
        return;
      }
    }

    setSubmitting(true);
    setUploadInProgress(true);
    let anyError = false;

    for (const it of pendingItems) {
      const chosenAlbum = albums.find((a) => (a.albumId || a.id) === it.albumId);
      updateItem(it.id, { status: 'uploading', progress: 0, error: null });
      try {
        await submitPhotoForReview({
          file: it.file,
          title: it.title,
          caption: it.caption,
          albumId: it.albumId,
          albumTitle: chosenAlbum?.title || 'Batch 2023',
          eventDate: it.eventDate,
          allowDownload: it.allowDownload,
          userProfile: profile,
          onProgress: (pct) => updateItem(it.id, { progress: pct }),
        });
        updateItem(it.id, { status: 'submitted', progress: 100 });
      } catch (err) {
        anyError = true;
        updateItem(it.id, {
          status: 'error',
          error: err.message || 'Upload failed. Please retry.',
        });
      }
    }

    setSubmitting(false);
    setUploadInProgress(false);
    if (!anyError) {
      setAllDone(true);
    }
  };

  const readyCount = items.filter((it) => it.status === 'ready' || it.status === 'error').length;

  return (
    <div className="container-archive py-10 sm:py-14">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-royal-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="mt-4 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
          Contributor Upload
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-4xl">
          Submit Batch 2023 Photographs
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          Upload one or multiple school photographs, add meaningful captions and dates, and choose
          an album. Images are automatically optimized before upload.
        </p>
      </div>

      {/* Moderation Notice */}
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-royal-200 bg-royal-50/70 p-4 text-xs leading-relaxed text-royal-950 sm:text-sm">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-royal-700" />
        <div>
          <strong>Private Until Approved:</strong> Submitting a photograph does{' '}
          <strong>not</strong> publish it immediately. Every submission is stored privately and
          reviewed by a Batch 2023 administrator before appearing in our public yearbook.
        </div>
      </div>

      {albums.length === 0 && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          No albums exist in Firestore yet. An administrator must seed or create albums before
          photographs can be submitted.
        </div>
      )}

      {globalError && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      {allDone && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">All photographs submitted for review!</p>
              <p className="mt-0.5 text-xs sm:text-sm">
                You can track their approval status anytime in My Contributions.
              </p>
            </div>
          </div>
          <Link to="/dashboard/contributions" className="btn-primary py-2 text-xs">
            View My Contributions
          </Link>
        </div>
      )}

      {/* Offline Upload Warning */}
      {!isOnline && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <strong>Internet Connection Required to Upload:</strong> You are currently offline.
            Submission is temporarily disabled so your photographs are never silently lost. Keep
            this page open and submit once you reconnect.
          </div>
        </div>
      )}

      {/* Dropzone & Mobile Camera Picker */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFilesSelected(e.dataTransfer.files);
        }}
        className="mt-7 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-royal-300 bg-white px-6 py-10 text-center transition hover:border-royal-500 hover:bg-royal-50/40"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-royal-100 text-royal-800">
          <Upload className="h-7 w-7" />
        </div>
        <p className="mt-4 font-serif text-xl font-semibold text-navy-900">
          Select or capture Batch 2023 photographs
        </p>
        <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
          JPEG, PNG, WebP, or GIF • Up to {UPLOAD_CONFIG.maxFileSizeMB} MB per photo • Up to{' '}
          {UPLOAD_CONFIG.maxBatchFiles} photos per batch
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <label className="btn-primary min-h-[44px] cursor-pointer">
            <Images className="h-4 w-4" />
            <span>Choose from Device</span>
            <input
              type="file"
              multiple
              accept={UPLOAD_CONFIG.acceptedExtensions}
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
              disabled={submitting || albums.length === 0}
            />
          </label>

          <label className="btn-secondary min-h-[44px] cursor-pointer">
            <Camera className="h-4 w-4" />
            <span>Use Camera</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
              disabled={submitting || albums.length === 0}
            />
          </label>
        </div>
      </div>

      {/* Queued Photos Form */}
      {items.length > 0 && (
        <form onSubmit={handleSubmitAll} className="mt-8 space-y-5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="card-archive overflow-hidden p-5 sm:p-6"
            >
              <div className="grid gap-6 md:grid-cols-12">
                {/* Preview */}
                <div className="md:col-span-4">
                  <div className="relative overflow-hidden rounded-2xl bg-slate-100">
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    {item.status !== 'uploading' && item.status !== 'submitted' && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="absolute right-2.5 top-2.5 rounded-full bg-navy-950/75 p-1.5 text-white hover:bg-rose-600"
                        aria-label="Remove photo"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-navy-950/70 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      #{idx + 1} • {formatFileSize(item.file.size)}
                    </span>
                  </div>

                  {item.isDuplicate && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        A matching file already exists in the archive or moderation queue. Please
                        verify this isn&rsquo;t a duplicate before submitting.
                      </span>
                    </div>
                  )}

                  {item.status === 'uploading' && (
                    <div className="mt-3">
                      <div className="flex justify-between text-xs font-medium text-royal-800">
                        <span>Uploading securely…</span>
                        <span>{item.progress}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-royal-100">
                        <div
                          className="h-full bg-royal-700 transition-all duration-200"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {item.status === 'submitted' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Submitted — Pending Admin Review</span>
                    </div>
                  )}

                  {item.error && (
                    <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {item.error}
                    </div>
                  )}
                </div>

                {/* Metadata Inputs */}
                <div className="space-y-4 md:col-span-8">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Photo Title <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={140}
                        disabled={item.status === 'uploading' || item.status === 'submitted'}
                        value={item.title}
                        onChange={(e) => updateItem(item.id, { title: e.target.value })}
                        placeholder="e.g., Grade 12 Retreat Bonfire"
                        className="input-archive mt-1"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Select Album <span className="text-rose-500">*</span>
                      </label>
                      <select
                        required
                        disabled={item.status === 'uploading' || item.status === 'submitted'}
                        value={item.albumId}
                        onChange={(e) => updateItem(item.id, { albumId: e.target.value })}
                        className="input-archive mt-1"
                      >
                        <option value="" disabled>
                          Choose an album…
                        </option>
                        {albums.map((a) => (
                          <option key={a.albumId || a.id} value={a.albumId || a.id}>
                            {a.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Caption / Story Behind the Memory
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      disabled={item.status === 'uploading' || item.status === 'submitted'}
                      value={item.caption}
                      onChange={(e) => updateItem(item.id, { caption: e.target.value })}
                      placeholder="Who is in this photo? What happened that day?"
                      className="input-archive mt-1"
                    />
                  </div>

                  <div className="grid items-end gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Approximate Event Date
                      </label>
                      <input
                        type="date"
                        min="2008-01-01"
                        max="2035-12-31"
                        disabled={item.status === 'uploading' || item.status === 'submitted'}
                        value={item.eventDate}
                        onChange={(e) => updateItem(item.id, { eventDate: e.target.value })}
                        className="input-archive mt-1"
                      />
                    </div>

                    <label className="flex items-center gap-2 pb-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        disabled={item.status === 'uploading' || item.status === 'submitted'}
                        checked={item.allowDownload}
                        onChange={(e) => updateItem(item.id, { allowDownload: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-royal-800"
                      />
                      <span>Allow visitors to download once published</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <p className="text-xs text-slate-600 sm:text-sm">
              By submitting, you confirm these photographs are appropriate for public viewing in
              our Batch 2023 digital yearbook once approved.
            </p>
            <button
              type="submit"
              disabled={submitting || readyCount === 0 || !isOnline}
              className="btn-primary min-h-[44px] shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Submitting…</span>
                </>
              ) : (
                <>
                  <Images className="h-4 w-4" />
                  <span>
                    Submit {readyCount} {readyCount === 1 ? 'Photograph' : 'Photographs'} for Review
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
