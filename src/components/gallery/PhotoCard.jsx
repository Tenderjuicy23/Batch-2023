import { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Heart, FolderOpen, Star } from 'lucide-react';
import { formatDisplayDate } from '../../utils/imageUtils';
import { useAuth } from '../../context/AuthContext';

export default function PhotoCard({ photo, onSelect, showFeaturedBadge = false }) {
  const { isApproved, favoriteIds, toggleFavorite } = useAuth();
  const [loaded, setLoaded] = useState(false);
  const isFavorited = favoriteIds.has(photo.id || photo.photoId);
  const imageSrc = photo.thumbnailUrl || photo.publishedUrl;

  const handleFavoriteClick = async (e) => {
    e.stopPropagation();
    try {
      await toggleFavorite(photo.id || photo.photoId);
    } catch {
      // handled silently if offline
    }
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      onClick={() => onSelect?.(photo)}
      className="masonry-item group cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
    >
      <div className="relative overflow-hidden bg-slate-100">
        {imageSrc ? (
          <>
            {!loaded && <div className="aspect-[4/3] w-full animate-pulse bg-slate-200/80" />}
            <img
              src={imageSrc}
              alt={photo.title || 'Batch 2023 memory'}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={`block h-auto w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.03] ${
                loaded ? 'opacity-100' : 'h-0 opacity-0'
              }`}
            />
          </>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center bg-royal-50 text-royal-300">
            <FolderOpen className="h-10 w-10" />
          </div>
        )}

        {/* Subtle gradient overlay on hover */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* Top badges */}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          {showFeaturedBadge && photo.isFeatured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-royal-900/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
              Featured
            </span>
          )}
        </div>

        {/* Private Favorite button (approved logged-in batchmates only) */}
        {isApproved && (
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={isFavorited ? 'Remove from saved memories' : 'Save memory'}
            className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition ${
              isFavorited
                ? 'bg-rose-500 text-white shadow-sm'
                : 'bg-white/85 text-slate-700 opacity-0 group-hover:opacity-100 hover:bg-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      {/* Editorial Caption Footer */}
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-royal-700">
          <span className="truncate">{photo.albumTitle || 'Batch 2023'}</span>
          {photo.eventYear && <span className="shrink-0 text-slate-400">{photo.eventYear}</span>}
        </div>
        <h3 className="mt-1 font-serif text-base font-semibold leading-snug text-navy-900 line-clamp-2">
          {photo.title}
        </h3>
        {photo.caption && (
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
            {photo.caption}
          </p>
        )}
        {photo.eventDate && (
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
            <Calendar className="h-3 w-3" />
            <span>{formatDisplayDate(photo.eventDate)}</span>
          </div>
        )}
      </div>
    </motion.article>
  );
}
