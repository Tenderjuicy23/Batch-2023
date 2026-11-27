import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Share2,
  Check,
  Camera,
  Upload,
  Loader2,
  Images,
} from 'lucide-react';
import { fetchAlbumById } from '../../services/albumService';
import { fetchApprovedPhotos } from '../../services/photoService';
import { INITIAL_ALBUMS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import PhotoCard from '../../components/gallery/PhotoCard';
import PhotoLightbox from '../../components/gallery/PhotoLightbox';
import EmptyState from '../../components/common/EmptyState';

export default function AlbumDetailsPage() {
  const { albumId } = useParams();
  const { isApproved } = useAuth();
  const { settings } = useSiteSettings();

  const [album, setAlbum] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [copied, setCopied] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [slideshowStart, setSlideshowStart] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      fetchAlbumById(albumId).catch(() => null),
      fetchApprovedPhotos({ albumId, pageSize: 24 }).catch(() => ({
        photos: [],
        nextCursor: null,
        hasMore: false,
      })),
    ])
      .then(([albumDoc, photosRes]) => {
        if (!active) return;
        const fallback = INITIAL_ALBUMS.find((a) => a.albumId === albumId) || null;
        setAlbum(albumDoc || fallback);
        setPhotos(photosRes.photos);
        setNextCursor(photosRes.nextCursor);
        setHasMore(photosRes.hasMore);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [albumId]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchApprovedPhotos({
        albumId,
        pageSize: 24,
        lastDoc: nextCursor,
      });
      setPhotos((prev) => [...prev, ...res.photos]);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleShareAlbum = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copy album link:', url);
    }
  };

  if (loading) {
    return (
      <div className="container-archive py-14">
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200" />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="container-archive py-16">
        <EmptyState
          icon={Images}
          title="Album Not Found"
          description="This album may have been removed or renamed."
          action={
            <Link to="/albums" className="btn-primary">
              Back to All Albums
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-archive py-10 sm:py-14">
      <Link
        to="/albums"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-royal-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>All Albums</span>
      </Link>

      {/* Album Editorial Banner */}
      <div className="relative mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-royal-950 via-royal-900 to-navy-900 text-white shadow-editorial">
        {album.coverImage && (
          <img
            src={album.coverImage}
            alt={album.title}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        )}
        <div className="relative flex flex-col justify-between gap-6 p-7 sm:p-10 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {album.category && (
                <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">
                  {album.category}
                </span>
              )}
              {album.yearRange && <span className="text-royal-200">{album.yearRange}</span>}
              <span className="text-royal-200">
                • {photos.length} {photos.length === 1 ? 'photo' : 'photos'} loaded
              </span>
            </div>
            <h1 className="mt-3 font-serif text-3xl font-bold sm:text-4xl lg:text-5xl">
              {album.title}
            </h1>
            {album.description && (
              <p className="mt-3 text-sm leading-relaxed text-royal-100 sm:text-base">
                {album.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {settings?.gallerySettings?.enableSlideshow !== false && photos.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSlideshowStart(true);
                  setLightboxIndex(0);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-royal-950 shadow-sm transition hover:bg-royal-50"
              >
                <Play className="h-4 w-4" />
                <span>Slideshow</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShareAlbum}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Share2 className="h-4 w-4" />}
              <span>{copied ? 'Link Copied!' : 'Share Album'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Photos */}
      <div className="mt-10">
        {photos.length > 0 ? (
          <>
            <div className="masonry-grid">
              {photos.map((photo, idx) => (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  onSelect={() => {
                    setSlideshowStart(false);
                    setLightboxIndex(idx);
                  }}
                />
              ))}
            </div>

            {hasMore && (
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
                      <span>Loading…</span>
                    </>
                  ) : (
                    <span>Load More Photos</span>
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={Camera}
            title="This Album Is Waiting for Memories"
            description={`No approved photographs have been added to "${album.title}" yet. If you have photos from these moments, submit them for review!`}
            action={
              <Link to={isApproved ? '/dashboard/upload' : '/register'} className="btn-primary">
                <Upload className="h-4 w-4" />
                <span>Contribute to This Album</span>
              </Link>
            }
          />
        )}
      </div>

      <PhotoLightbox
        photos={photos}
        currentIndex={lightboxIndex}
        initialSlideshow={slideshowStart}
        onClose={() => {
          setLightboxIndex(-1);
          setSlideshowStart(false);
        }}
        onNavigate={setLightboxIndex}
      />
    </div>
  );
}
