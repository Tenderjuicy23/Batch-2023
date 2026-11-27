import { useEffect, useMemo, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { fetchAlbums } from '../../services/albumService';
import { INITIAL_ALBUMS } from '../../config/constants';
import AlbumCard from '../../components/albums/AlbumCard';
import EmptyState from '../../components/common/EmptyState';

export default function AlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [isUnseededFallback, setIsUnseededFallback] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchAlbums()
      .then((list) => {
        if (!mounted) return;
        if (list.length > 0) {
          setAlbums(list);
          setIsUnseededFallback(false);
        } else {
          // Clearly display initial album structure if Firestore has not been seeded yet
          setAlbums(INITIAL_ALBUMS.map((a) => ({ ...a, photoCount: 0, coverImage: null })));
          setIsUnseededFallback(true);
        }
      })
      .catch(() => {
        if (!mounted) return;
        setAlbums(INITIAL_ALBUMS.map((a) => ({ ...a, photoCount: 0, coverImage: null })));
        setIsUnseededFallback(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    albums.forEach((a) => {
      if (a.category) set.add(a.category);
    });
    return Array.from(set);
  }, [albums]);

  const visibleAlbums = useMemo(() => {
    if (activeCategory === 'All') return albums;
    return albums.filter((a) => a.category === activeCategory);
  }, [albums, activeCategory]);

  return (
    <div className="container-archive py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
          Curated Collections
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-5xl">
          Batch 2023 Photo Albums
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          Every school milestone, celebration, and candid classroom day organized into timeless
          albums you can revisit and share with family and classmates.
        </p>
      </div>

      {isUnseededFallback && (
        <div className="mt-6 rounded-2xl border border-royal-200 bg-royal-50/70 px-4 py-3 text-xs text-royal-900 sm:text-sm">
          Showing the 9 standard Batch 2023 album categories. Run{' '}
          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">
            npm run seed:albums
          </code>{' '}
          or create albums in the Admin Dashboard to populate Firestore.
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="mt-7 flex flex-wrap items-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeCategory === cat
                ? 'bg-royal-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-royal-300 hover:text-royal-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="mt-8">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : visibleAlbums.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAlbums.map((album) => (
              <AlbumCard key={album.albumId || album.id} album={album} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FolderOpen}
            title="No Albums in This Category"
            description="Select another category to explore our Batch 2023 collections."
          />
        )}
      </div>
    </div>
  );
}
