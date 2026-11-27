import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Link2,
  Check,
  Play,
  Pause,
  Calendar,
  FolderOpen,
  Heart,
  User,
} from 'lucide-react';
import { formatDisplayDate } from '../../utils/imageUtils';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { useAuth } from '../../context/AuthContext';

export default function PhotoLightbox({
  photos = [],
  currentIndex = -1,
  onClose,
  onNavigate,
  initialSlideshow = false,
}) {
  const { settings } = useSiteSettings();
  const { isApproved, favoriteIds, toggleFavorite } = useAuth();
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);
  const [isPlaying, setIsPlaying] = useState(initialSlideshow);
  const touchStartX = useRef(null);

  const isOpen = currentIndex >= 0 && currentIndex < photos.length;
  const photo = isOpen ? photos[currentIndex] : null;
  const photoId = photo?.id || photo?.photoId;
  const isFavorited = photoId ? favoriteIds.has(photoId) : false;

  const canDownload =
    Boolean(settings?.downloadSettings?.allowPublicDownloads) && photo?.allowDownload !== false;
  const slideshowEnabled = settings?.gallerySettings?.enableSlideshow !== false;
  const intervalMs = settings?.gallerySettings?.slideshowIntervalMs || 5000;

  const goPrev = useCallback(() => {
    if (photos.length <= 1) return;
    setZoom(1);
    onNavigate((currentIndex - 1 + photos.length) % photos.length);
  }, [currentIndex, photos.length, onNavigate]);

  const goNext = useCallback(() => {
    if (photos.length <= 1) return;
    setZoom(1);
    onNavigate((currentIndex + 1) % photos.length);
  }, [currentIndex, photos.length, onNavigate]);

  useEffect(() => {
    setZoom(1);
  }, [currentIndex]);

  useEffect(() => {
    setIsPlaying(initialSlideshow);
  }, [initialSlideshow, isOpen]);

  // Keyboard navigation & scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)));
      if (e.key === '-') setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, goPrev, goNext]);

  // Slideshow timer
  useEffect(() => {
    if (!isOpen || !isPlaying || photos.length <= 1) return;
    const timer = setInterval(goNext, intervalMs);
    return () => clearInterval(timer);
  }, [isOpen, isPlaying, photos.length, goNext, intervalMs]);

  const handleCopyLink = async () => {
    if (!photoId) return;
    const shareUrl = `${window.location.origin}/memories?photo=${encodeURIComponent(photoId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copy this memory link:', shareUrl);
    }
  };

  const handleDownload = async () => {
    if (!canDownload || !photo?.publishedUrl) return;
    try {
      const response = await fetch(photo.publishedUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${(photo.title || 'batch-2023-memory').replace(/[^a-z0-9-_]+/gi, '_')}.webp`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(photo.publishedUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || zoom > 1) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 48) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  return (
    <AnimatePresence>
      {isOpen && photo && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex flex-col bg-navy-950/95 text-white backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={photo.title || 'Photograph viewer'}
        >
          {/* Top Toolbar */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span className="rounded-full bg-white/10 px-3 py-1 font-medium text-white">
                {currentIndex + 1} / {photos.length}
              </span>
              {photo.albumTitle && (
                <Link
                  to={`/albums/${photo.albumId}`}
                  onClick={onClose}
                  className="hidden items-center gap-1.5 text-royal-200 transition hover:text-white sm:inline-flex"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>{photo.albumTitle}</span>
                </Link>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {slideshowEnabled && photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    isPlaying
                      ? 'bg-royal-600 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Slideshow'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
                disabled={zoom <= 1}
                className="rounded-full bg-white/10 p-2 text-slate-200 hover:bg-white/20 disabled:opacity-40"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))}
                disabled={zoom >= 3}
                className="rounded-full bg-white/10 p-2 text-slate-200 hover:bg-white/20 disabled:opacity-40"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="rounded-full bg-white/10 p-2 text-slate-200 hover:bg-white/20"
                  aria-label="Reset zoom"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}

              {isApproved && (
                <button
                  type="button"
                  onClick={() => toggleFavorite(photoId)}
                  className={`rounded-full p-2 transition ${
                    isFavorited
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                  aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
                >
                  <Heart className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`} />
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20"
                aria-label="Copy photo link"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>

              {canDownload && (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20"
                  aria-label="Download photograph"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="ml-1 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
                aria-label="Close viewer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Main Image Stage */}
          <div
            className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {photos.length > 1 && (
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-navy-900/75 p-2.5 text-white shadow-lg ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-royal-800 sm:left-6 sm:p-3"
                aria-label="Previous photograph"
              >
                <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            )}

            <motion.img
              key={photoId}
              src={photo.publishedUrl || photo.thumbnailUrl}
              alt={photo.title}
              initial={{ opacity: 0.4, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
              className="max-h-[68vh] max-w-full rounded-xl object-contain shadow-2xl transition-transform duration-200"
            />

            {photos.length > 1 && (
              <button
                type="button"
                onClick={goNext}
                className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-navy-900/75 p-2.5 text-white shadow-lg ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-royal-800 sm:right-6 sm:p-3"
                aria-label="Next photograph"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            )}
          </div>

          {/* Bottom Editorial Caption Panel */}
          <div className="border-t border-white/10 bg-navy-900/80 px-4 py-4 sm:px-8">
            <div className="mx-auto flex max-w-4xl flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="font-serif text-lg font-semibold text-white sm:text-xl">
                  {photo.title}
                </h3>
                {photo.caption && (
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-300">
                    {photo.caption}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                {photo.eventDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-royal-300" />
                    {formatDisplayDate(photo.eventDate)}
                  </span>
                )}
                {photo.submittedByName && (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-royal-300" />
                    Shared by {photo.submittedByName}
                  </span>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
