import { useEffect, useState } from 'react';
import { Save, Star, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { updateSiteSettings } from '../../services/settingsService';
import { fetchAdminPhotos } from '../../services/photoService';
import { SUBMISSION_STATUS } from '../../config/constants';

export default function AdminSettingsPage() {
  const { settings, refreshSettings } = useSiteSettings();
  const [approvedPhotos, setApprovedPhotos] = useState([]);
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    fetchAdminPhotos(SUBMISSION_STATUS.APPROVED, 60)
      .then(setApprovedPhotos)
      .catch(() => setApprovedPhotos([]));
  }, []);

  const toggleFeaturedId = (photoId) => {
    setForm((prev) => {
      const current = new Set(prev.featuredPhotos || []);
      if (current.has(photoId)) current.delete(photoId);
      else current.add(photoId);
      return { ...prev, featuredPhotos: Array.from(current) };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await updateSiteSettings(form);
      await refreshSettings();
      setBanner({ type: 'success', text: 'Homepage content and archive settings saved.' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-navy-900">Homepage &amp; Settings</h2>
          <p className="mt-1 text-sm text-slate-600">
            Customize homepage copy, pick Featured Memories, and configure downloads &amp; directory
            visibility.
          </p>
        </div>
        <button type="submit" disabled={saving} className="btn-primary py-2.5 text-xs">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>{saving ? 'Saving…' : 'Save Settings'}</span>
        </button>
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

      {/* Homepage Copy */}
      <section className="card-archive space-y-4 p-6">
        <h3 className="font-serif text-xl font-bold text-navy-900">Homepage Content</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Hero Heading</label>
            <input
              type="text"
              maxLength={120}
              value={form.homepageContent?.heroTitle || ''}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  homepageContent: { ...p.homepageContent, heroTitle: e.target.value },
                }))
              }
              className="input-archive mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Featured Section Heading
            </label>
            <input
              type="text"
              maxLength={100}
              value={form.homepageContent?.featuredSectionTitle || ''}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  homepageContent: { ...p.homepageContent, featuredSectionTitle: e.target.value },
                }))
              }
              className="input-archive mt-1"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Hero Subtitle</label>
          <textarea
            rows={2}
            maxLength={360}
            value={form.homepageContent?.heroSubtitle || ''}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                homepageContent: { ...p.homepageContent, heroSubtitle: e.target.value },
              }))
            }
            className="input-archive mt-1"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Batch Quote Banner</label>
          <textarea
            rows={2}
            maxLength={280}
            value={form.homepageContent?.featuredQuote || ''}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                homepageContent: { ...p.homepageContent, featuredQuote: e.target.value },
              }))
            }
            className="input-archive mt-1"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Top Announcement Bar (Leave blank to hide)
          </label>
          <input
            type="text"
            maxLength={240}
            placeholder="e.g., Batch 2023 Homecoming Reunion — December 28 in Kiangan!"
            value={form.homepageContent?.announcement || ''}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                homepageContent: { ...p.homepageContent, announcement: e.target.value },
              }))
            }
            className="input-archive mt-1"
          />
        </div>
      </section>

      {/* Gallery & Download Controls */}
      <section className="card-archive space-y-4 p-6">
        <h3 className="font-serif text-xl font-bold text-navy-900">
          Gallery, Directory &amp; Download Controls
        </h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
            <input
              type="checkbox"
              checked={Boolean(form.gallerySettings?.enablePublicDirectory)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  gallerySettings: { ...p.gallerySettings, enablePublicDirectory: e.target.checked },
                }))
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">Enable Public Batchmate Directory</strong>
              <span className="text-xs text-slate-500">
                Displays opted-in approved batchmates (never emails).
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
            <input
              type="checkbox"
              checked={form.gallerySettings?.enableSlideshow !== false}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  gallerySettings: { ...p.gallerySettings, enableSlideshow: e.target.checked },
                }))
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">Enable Slideshow Mode</strong>
              <span className="text-xs text-slate-500">
                Allows visitors to auto-play photo galleries and albums.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
            <input
              type="checkbox"
              checked={form.gallerySettings?.enableOnThisDay !== false}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  gallerySettings: { ...p.gallerySettings, enableOnThisDay: e.target.checked },
                }))
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">Enable &ldquo;On This Day&rdquo; Strip</strong>
              <span className="text-xs text-slate-500">
                Highlights dated memories from previous years on today&rsquo;s calendar date.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
            <input
              type="checkbox"
              checked={Boolean(form.downloadSettings?.allowPublicDownloads)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  downloadSettings: {
                    ...p.downloadSettings,
                    allowPublicDownloads: e.target.checked,
                  },
                }))
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">Permit Public Photo Downloads</strong>
              <span className="text-xs text-slate-500">
                Shows the download button in the full-screen viewer for eligible photos.
              </span>
            </span>
          </label>
        </div>
      </section>

      {/* Featured Memories Picker */}
      <section className="card-archive p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-xl font-bold text-navy-900">Featured Memories</h3>
            <p className="mt-1 text-xs text-slate-500">
              Select approved photographs to highlight in the homepage Featured section (
              {(form.featuredPhotos || []).length} selected).
            </p>
          </div>
        </div>

        {approvedPhotos.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {approvedPhotos.map((photo) => {
              const selected = (form.featuredPhotos || []).includes(photo.id);
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => toggleFeaturedId(photo.id)}
                  className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${
                    selected ? 'border-royal-700 ring-2 ring-royal-200' : 'border-transparent'
                  }`}
                >
                  <img
                    src={photo.thumbnailUrl || photo.publishedUrl}
                    alt={photo.title}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <span
                    className={`absolute right-2 top-2 rounded-full p-1.5 ${
                      selected ? 'bg-amber-400 text-navy-950' : 'bg-navy-950/50 text-white'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${selected ? 'fill-current' : ''}`} />
                  </span>
                  <div className="bg-white p-2">
                    <p className="truncate text-xs font-semibold text-navy-900">{photo.title}</p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            Approve photographs in Photo Moderation first to select featured homepage memories.
          </p>
        )}
      </section>
    </form>
  );
}
