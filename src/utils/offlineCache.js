/**
 * Strictly PUBLIC-ONLY local metadata cache for offline browsing.
 * NEVER stores pending/rejected submissions, user emails, tokens, or admin data.
 */
const KEYS = {
  ALBUMS: 'sjski_b23_public_albums_v1',
  PHOTOS: 'sjski_b23_public_photos_v1',
  SETTINGS: 'sjski_b23_public_settings_v1',
};

const MAX_CACHED_PHOTOS = 60;

function safeRead(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or private browsing — fail gracefully
  }
}

export function sanitizePublicPhotoForCache(photo) {
  if (!photo || photo.submissionStatus !== 'approved') return null;
  return {
    id: photo.id || photo.photoId,
    photoId: photo.photoId || photo.id,
    title: photo.title || '',
    caption: photo.caption || '',
    albumId: photo.albumId || '',
    albumTitle: photo.albumTitle || '',
    submittedByName: photo.submittedByName || '',
    submissionStatus: 'approved',
    publishedUrl: photo.publishedUrl || null,
    thumbnailUrl: photo.thumbnailUrl || null,
    width: photo.width || null,
    height: photo.height || null,
    eventDate: photo.eventDate || null,
    eventYear: photo.eventYear || null,
    eventMonthDay: photo.eventMonthDay || null,
    allowDownload: photo.allowDownload !== false,
    isFeatured: Boolean(photo.isFeatured),
  };
}

export function cachePublicAlbums(albums = []) {
  if (!Array.isArray(albums) || albums.length === 0) return;
  const clean = albums.map((a) => ({
    id: a.id || a.albumId,
    albumId: a.albumId || a.id,
    title: a.title || '',
    description: a.description || '',
    coverImage: a.coverImage || null,
    category: a.category || '',
    yearRange: a.yearRange || '',
    order: a.order || 0,
    photoCount: Number(a.photoCount || 0),
  }));
  safeWrite(KEYS.ALBUMS, { savedAt: Date.now(), items: clean });
}

export function readCachedPublicAlbums() {
  return safeRead(KEYS.ALBUMS, { items: [] }).items || [];
}

export function cacheApprovedPhotos(photos = []) {
  if (!Array.isArray(photos) || photos.length === 0) return;
  const existing = readCachedApprovedPhotos();
  const byId = new Map();

  for (const p of photos) {
    const clean = sanitizePublicPhotoForCache(p);
    if (clean) byId.set(clean.id, clean);
  }
  for (const p of existing) {
    if (p?.id && !byId.has(p.id) && p.submissionStatus === 'approved') {
      byId.set(p.id, p);
    }
  }

  const merged = Array.from(byId.values()).slice(0, MAX_CACHED_PHOTOS);
  safeWrite(KEYS.PHOTOS, { savedAt: Date.now(), items: merged });
}

export function readCachedApprovedPhotos({ albumId = null, eventYear = null, featuredOnly = false } = {}) {
  const items = safeRead(KEYS.PHOTOS, { items: [] }).items || [];
  return items.filter((p) => {
    if (p.submissionStatus !== 'approved') return false;
    if (albumId && albumId !== 'all' && p.albumId !== albumId) return false;
    if (eventYear && eventYear !== 'all' && Number(p.eventYear) !== Number(eventYear)) return false;
    if (featuredOnly && !p.isFeatured) return false;
    return true;
  });
}

export function cachePublicSiteSettings(settings) {
  if (!settings) return;
  safeWrite(KEYS.SETTINGS, { savedAt: Date.now(), data: settings });
}

export function readCachedPublicSiteSettings() {
  return safeRead(KEYS.SETTINGS, { data: null }).data || null;
}
