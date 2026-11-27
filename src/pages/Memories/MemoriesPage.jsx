import { useEffect, useMemo, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  Play,
  Heart,
  X,
  Camera,
  Loader2,
  Upload,
} from 'lucide-react';
import { fetchApprovedPhotos, fetchPhotoById } from '../../services/photoService';
import { fetchAlbums } from '../../services/albumService';
import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import PhotoCard from '../../components/gallery/PhotoCard';
import PhotoLightbox from '../../components/gallery/PhotoLightbox';
import EmptyState from '../../components/common/EmptyState';

const EVENT_YEARS = [
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  '2019',
  '2018',
  '2017',
];

export default function MemoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isApproved, favoriteIds } = useAuth();
  const { settings } = useSiteSettings();

  const [albums, setAlbums] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selectedAlbum, setSelectedAlbum] = useState(searchParams.get('album') || 'all');
  const [selectedYear, setSelectedYear] = useState(searchParams.get('year') || 'all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [savedOnly, setSavedOnly] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [slideshowStart, setSlideshowStart] = useState(false);

  useEffect(() => {
    fetchAlbums()
      .then(setAlbums)
      .catch(() => setAlbums([]));
  }, []);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchApprovedPhotos({
        albumId: selectedAlbum,
        eventYear: selectedYear,
        pageSize: 24,
      });
      setPhotos(res.photos);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      console.error('Failed to load gallery:', err);
      setPhotos([]);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [selectedAlbum, selectedYear]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  // Deep-link handling for ?photo=<photoId>
  useEffect(() => {
    const sharedPhotoId = searchParams.get('photo');
    if (!sharedPhotoId || loading) return;

    const existingIdx = photos.findIndex((p) => (p.id || p.photoId) === sharedPhotoId);
    if (existingIdx >= 0) {
      setLightboxIndex(existingIdx);
      return;
    }

    // Fetch single approved photo if not on current page
    fetchPhotoById(sharedPhotoId)
      .then((found) => {
        if (found && found.submissionStatus === 'approved') {
          setPhotos((prev) => {
            if (prev.some((p) => (p.id || p.photoId) === found.id)) return prev;
            return [found, ...prev];
          });
          setLightboxIndex(0);
        }
      })
      .catch(() => {});
  }, [searchParams, loading, photos.length]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchApprovedPhotos({
        albumId: selectedAlbum,
        eventYear: selectedYear,
        pageSize: 24,
        lastDoc: nextCursor,
      });
      setPhotos((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...res.photos.filter((p) => !seen.has(p.id))];
      });
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos.filter((photo) => {
      if (savedOnly && !favoriteIds.has(photo.id || photo.photoId)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        photo.title,
        photo.caption,
        photo.albumTitle,
        photo.eventDate,
        String(photo.eventYear || ''),
        photo.submittedByName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [photos, searchQuery, savedOnly, favoriteIds]);

  const openPhoto = (photo, autoplay = false) => {
    const idx = filteredPhotos.findIndex((p) => (p.id || p.photoId) === (photo.id || photo.photoId));
    if (idx >= 0) {
      setSlideshowStart(autoplay);
      setLightboxIndex(idx);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('photo', photo.id || photo.photoId);
      setSearchParams(nextParams, { replace: true });
    }
  };

  const closeLightbox = () => {
    setLightboxIndex(-1);
    setSlideshowStart(false);
    if (searchParams.has('photo')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('photo');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const clearFilters = () => {
    setSelectedAlbum('all');
    setSelectedYear('all');
    setSearchQuery('');
    setSavedOnly(false);
  };

  const hasActiveFilters =
    selectedAlbum !== 'all' || selectedYear !== 'all' || searchQuery.trim() !== '' || savedOnly;

  return (
    <div className="container-archive py-10 sm:py-14">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
            Public Photography Archive
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-5xl">
            Our Memories Gallery
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Browse every administrator-approved photograph from Saint Joseph School of Kiangan Inc.
            Batch 2023. Search by caption, filter by school year or album, or launch slideshow mode.
          </p>
        </div>

        {settings?.gallerySettings?.enableSlideshow !== false && filteredPhotos.length > 0 && (
          <button
            type="button"
            onClick={() => openPhoto(filteredPhotos[0], true)}
            className="btn-primary shrink-0"
          >
            <Play className="h-4 w-4" />
            <span>Play Slideshow</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="grid gap-3 md:grid-cols-12">
          {/* Search Input */}
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search captions, titles, events, or dates…"
              className="input-archive pl-10"
              aria-label="Search memories"
            />
          </div>

          {/* Album Filter */}
          <div className="md:col-span-3">
            <select
              value={selectedAlbum}
              onChange={(e) => setSelectedAlbum(e.target.value)}
              className="input-archive"
              aria-label="Filter by album"
            >
              <option value="all">All Albums</option>
              {albums.map((album) => (
                <option key={album.albumId || album.id} value={album.albumId || album.id}>
                  {album.title}
                </option>
              ))}
            </select>
          </div>

          {/* Year Filter */}
          <div className="md:col-span-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="input-archive"
              aria-label="Filter by year"
            >
              <option value="all">All Years</option>
              {EVENT_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Saved Toggle / Clear */}
          <div className="flex items-center gap-2 md:col-span-2">
            {isApproved && (
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  savedOnly
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`} />
                <span>Saved</span>
              </button>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                title="Reset filters"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-royal-600" />
            Showing <strong className="text-navy-900">{filteredPhotos.length}</strong> approved{' '}
            {filteredPhotos.length === 1 ? 'photograph' : 'photographs'}
          </span>
          <span>Only administrator-approved photographs are displayed publicly.</span>
        </div>
      </div>

      {/* Masonry Gallery */}
      <div className="mt-8">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : filteredPhotos.length > 0 ? (
          <>
            <div className="masonry-grid">
              {filteredPhotos.map((photo) => (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  showFeaturedBadge
                  onSelect={(p) => openPhoto(p, false)}
                />
              ))}
            </div>

            {hasMore && !savedOnly && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="btn-secondary"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading more memories…</span>
                    </>
                  ) : (
                    <span>Load More Memories</span>
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={Camera}
            title={hasActiveFilters ? 'No Matching Memories Found' : 'No Published Photographs Yet'}
            description={
              hasActiveFilters
                ? 'Try clearing your search keywords or switching album/year filters.'
                : 'Approved photographs from Batch 2023 will appear here as soon as they are published.'
            }
            action={
              hasActiveFilters ? (
                <button type="button" onClick={clearFilters} className="btn-secondary">
                  Reset Filters
                </button>
              ) : (
                <Link to={isApproved ? '/dashboard/upload' : '/register'} className="btn-primary">
                  <Upload className="h-4 w-4" />
                  <span>Contribute a Memory</span>
                </Link>
              )
            }
          />
        )}
      </div>

      <PhotoLightbox
        photos={filteredPhotos}
        currentIndex={lightboxIndex}
        initialSlideshow={slideshowStart}
        onClose={closeLightbox}
        onNavigate={(idx) => setLightboxIndex(idx)}
      />
    </div>
  );
}
