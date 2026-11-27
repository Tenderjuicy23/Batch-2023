import { Link } from 'react-router-dom';
import { ArrowRight, Images } from 'lucide-react';

export default function AlbumCard({ album }) {
  const count = Number(album.photoCount || 0);

  return (
    <Link
      to={`/albums/${album.albumId || album.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-royal-200 hover:shadow-card-hover"
    >
      <div className="relative aspect-[16/11] overflow-hidden bg-gradient-to-br from-royal-900 via-royal-800 to-navy-900">
        {album.coverImage ? (
          <img
            src={album.coverImage}
            alt={album.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-royal-100/90">
            <Images className="h-9 w-9 opacity-75" />
            <span className="mt-2 font-serif text-lg font-medium">{album.title}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-navy-950/10 to-transparent" />
        <div className="absolute left-4 top-4 flex items-center gap-2">
          {album.category && (
            <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-royal-900 backdrop-blur-sm">
              {album.category}
            </span>
          )}
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-medium text-white/90">
          <span>{album.yearRange || 'Batch 2023'}</span>
          <span className="rounded-full bg-navy-950/60 px-2.5 py-0.5 backdrop-blur-sm">
            {count} {count === 1 ? 'photo' : 'photos'}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-serif text-xl font-semibold text-navy-900 transition-colors group-hover:text-royal-800">
          {album.title}
        </h3>
        {album.description && (
          <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600 line-clamp-2">
            {album.description}
          </p>
        )}
        <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-royal-800">
          <span>Open Album</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  );
}
