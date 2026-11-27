import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Calendar, Images } from 'lucide-react';
import { JOURNEY_CHAPTERS, SCHOOL_INFO } from '../../config/constants';
import { fetchAlbums } from '../../services/albumService';

export default function YearbookPage() {
  const [albumsMap, setAlbumsMap] = useState({});

  useEffect(() => {
    fetchAlbums()
      .then((list) => {
        const map = {};
        list.forEach((a) => {
          map[a.albumId || a.id] = a;
        });
        setAlbumsMap(map);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="pb-12">
      {/* Yearbook Cover Header */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-royal-950 via-royal-900 to-navy-950 py-16 text-white sm:py-24">
        <div className="container-archive text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-royal-200">
            <BookOpen className="h-4 w-4" />
            <span>Digital Yearbook Chronicle</span>
          </div>
          <h1 className="mx-auto mt-5 max-w-3xl font-serif text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            The Story of {SCHOOL_INFO.batch}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-royal-100 sm:text-base">
            {SCHOOL_INFO.schoolName} — A chronological keepsake tracing every milestone from our
            first school bell in Kiangan to graduation day and life beyond.
          </p>
        </div>
      </section>

      {/* Chronological Editorial Timeline */}
      <section className="container-archive relative py-14 sm:py-20">
        {/* Vertical Spine Line on Desktop */}
        <div
          aria-hidden="true"
          className="absolute bottom-20 left-1/2 top-20 hidden w-px -translate-x-1/2 bg-gradient-to-b from-royal-200 via-royal-300 to-slate-200 lg:block"
        />

        <div className="space-y-14 lg:space-y-20">
          {JOURNEY_CHAPTERS.map((chapter, index) => {
            const album = albumsMap[chapter.albumId];
            const isEven = index % 2 === 0;

            return (
              <motion.article
                key={chapter.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.45 }}
                className="relative grid items-center gap-8 lg:grid-cols-2 lg:gap-14"
              >
                {/* Center Marker Dot */}
                <div
                  aria-hidden="true"
                  className="absolute left-1/2 top-1/2 hidden h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-royal-800 shadow-sm lg:flex"
                />

                {/* Cover Visual */}
                <div className={isEven ? 'lg:order-1' : 'lg:order-2'}>
                  <Link
                    to={`/albums/${chapter.albumId}`}
                    className="group relative block overflow-hidden rounded-3xl bg-gradient-to-br from-royal-900 to-navy-900 shadow-editorial"
                  >
                    {album?.coverImage ? (
                      <img
                        src={album.coverImage}
                        alt={chapter.yearbookTitle}
                        loading="lazy"
                        className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] flex-col items-center justify-center p-8 text-center text-royal-100">
                        <Images className="h-10 w-10 opacity-75" />
                        <p className="mt-3 font-serif text-2xl font-semibold">
                          {chapter.yearbookTitle}
                        </p>
                        <p className="mt-1 text-xs uppercase tracking-widest text-royal-300">
                          {chapter.period}
                        </p>
                      </div>
                    )}
                    <div className="absolute left-4 top-4 rounded-full bg-white/95 px-3.5 py-1 text-xs font-bold text-royal-900 shadow-sm">
                      {chapter.era}
                    </div>
                  </Link>
                </div>

                {/* Chapter Text */}
                <div className={`${isEven ? 'lg:order-2 lg:pl-4' : 'lg:order-1 lg:pr-4'}`}>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-royal-700">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{chapter.period}</span>
                  </div>
                  <h2 className="mt-3 font-serif text-3xl font-bold text-navy-900">
                    {chapter.yearbookTitle}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {chapter.description}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <Link to={`/albums/${chapter.albumId}`} className="btn-primary">
                      <span>Browse Memories</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <span className="text-xs font-medium text-slate-500">
                      Album: <strong className="text-navy-900">{album?.title || chapter.title}</strong>
                      {album ? ` (${album.photoCount || 0} photos)` : ''}
                    </span>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
