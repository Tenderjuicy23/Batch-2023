import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  FolderOpen,
  Upload,
  Sparkles,
  Calendar,
  BookOpen,
  Star,
} from 'lucide-react';
import { SCHOOL_INFO, JOURNEY_CHAPTERS } from '../../config/constants';
import { fetchApprovedPhotos, fetchOnThisDayMemories } from '../../services/photoService';
import { fetchAlbums } from '../../services/albumService';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { useAuth } from '../../context/AuthContext';
import PhotoCard from '../../components/gallery/PhotoCard';
import PhotoLightbox from '../../components/gallery/PhotoLightbox';
import EmptyState from '../../components/common/EmptyState';
import { formatDisplayDate } from '../../utils/imageUtils';

export default function HomePage() {
  const { settings } = useSiteSettings();
  const { isAuthenticated, isApproved } = useAuth();
  const [featuredPhotos, setFeaturedPhotos] = useState([]);
  const [latestPhotos, setLatestPhotos] = useState([]);
  const [onThisDayPhotos, setOnThisDayPhotos] = useState([]);
  const [albumsMap, setAlbumsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [lightboxState, setLightboxState] = useState({ photos: [], index: -1 });

  useEffect(() => {
    let active = true;

    async function loadHomepageData() {
      setLoading(true);
      try {
        const [featuredRes, latestRes, albumsList] = await Promise.all([
          fetchApprovedPhotos({ featuredOnly: true, pageSize: 6 }).catch(() => ({ photos: [] })),
          fetchApprovedPhotos({ pageSize: 12 }).catch(() => ({ photos: [] })),
          fetchAlbums().catch(() => []),
        ]);

        let otd = [];
        if (settings?.gallerySettings?.enableOnThisDay !== false) {
          otd = await fetchOnThisDayMemories().catch(() => []);
        }

        if (!active) return;

        const map = {};
        albumsList.forEach((a) => {
          map[a.albumId || a.id] = a;
        });
        setAlbumsMap(map);

        setFeaturedPhotos(
          featuredRes.photos.length > 0
            ? featuredRes.photos
            : latestRes.photos.slice(0, 4)
        );
        setLatestPhotos(latestRes.photos);
        setOnThisDayPhotos(otd);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadHomepageData();
    return () => {
      active = false;
    };
  }, [settings?.gallerySettings?.enableOnThisDay]);

  const contributeHref = isApproved ? '/dashboard/upload' : isAuthenticated ? '/dashboard' : '/register';
  const collagePhotos = (featuredPhotos.length > 0 ? featuredPhotos : latestPhotos).slice(0, 4);
  const heroTitle = settings?.homepageContent?.heroTitle || SCHOOL_INFO.tagline;
  const heroSubtitle = settings?.homepageContent?.heroSubtitle || SCHOOL_INFO.subtitle;
  const featuredLead = featuredPhotos[0] || null;
  const featuredSecondary = featuredPhotos.slice(1, 5);

  const openLightbox = (list, photo) => {
    const idx = list.findIndex((p) => (p.id || p.photoId) === (photo.id || photo.photoId));
    setLightboxState({ photos: list, index: Math.max(0, idx) });
  };

  return (
    <div>
      {/* Optional Admin Announcement Strip */}
      {settings?.homepageContent?.announcement && (
        <div className="bg-royal-900 px-4 py-2.5 text-center text-xs font-medium text-royal-100 sm:text-sm">
          <div className="container-archive flex items-center justify-center gap-2">
            <Sparkles className="h-4 w-4 text-royal-300" />
            <span>{settings.homepageContent.announcement}</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          HERO SECTION
         ===================================================================== */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-royal-50/40 to-archive-bg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-royal-200/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-0 h-72 w-72 rounded-full bg-royal-100/50 blur-3xl"
        />

        <div className="container-archive relative py-14 sm:py-20 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Editorial Intro Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-6"
            >
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-royal-200 bg-white py-1 pl-1.5 pr-4 text-xs font-semibold tracking-wide text-royal-900 shadow-sm">
                <img
                  src="/sjski-logo.png"
                  alt="SJSKI Seal"
                  className="h-6 w-6 rounded-full object-contain"
                />
                <span>{SCHOOL_INFO.schoolName}</span>
                <span className="text-royal-300">•</span>
                <span className="text-royal-700">{SCHOOL_INFO.batch}</span>
              </div>

              <h1 className="mt-6 font-serif text-4xl font-bold leading-[1.1] tracking-tight text-navy-900 sm:text-5xl lg:text-6xl">
                {heroTitle}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link to="/memories" className="btn-primary">
                  <Camera className="h-4 w-4" />
                  <span>Explore Our Memories</span>
                </Link>
                <Link to="/albums" className="btn-secondary">
                  <FolderOpen className="h-4 w-4" />
                  <span>View Our Albums</span>
                </Link>
                <Link
                  to={contributeHref}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-royal-900 transition hover:bg-royal-100/70"
                >
                  <Upload className="h-4 w-4" />
                  <span>Contribute a Memory</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-slate-200/80 pt-6">
                <div>
                  <p className="font-serif text-2xl font-bold text-royal-900">2023</p>
                  <p className="text-xs text-slate-500">Graduating Class</p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-bold text-royal-900">
                    {Object.keys(albumsMap).length || 9}
                  </p>
                  <p className="text-xs text-slate-500">Curated Albums</p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-bold text-royal-900">Public</p>
                  <p className="text-xs text-slate-500">Digital Yearbook</p>
                </div>
              </div>
            </motion.div>

            {/* Editorial Historical Photograph Collage */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="lg:col-span-6"
            >
              {collagePhotos.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-3 sm:space-y-4">
                    {collagePhotos[0] && (
                      <button
                        type="button"
                        onClick={() => openLightbox(collagePhotos, collagePhotos[0])}
                        className="group relative block w-full overflow-hidden rounded-3xl bg-slate-200 shadow-editorial"
                      >
                        <img
                          src={collagePhotos[0].thumbnailUrl || collagePhotos[0].publishedUrl}
                          alt={collagePhotos[0].title}
                          className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/75 to-transparent p-4 text-left text-white">
                          <p className="text-[11px] uppercase tracking-wider text-royal-200">
                            {collagePhotos[0].albumTitle}
                          </p>
                          <p className="font-serif text-sm font-semibold line-clamp-1">
                            {collagePhotos[0].title}
                          </p>
                        </div>
                      </button>
                    )}
                    {collagePhotos[2] && (
                      <button
                        type="button"
                        onClick={() => openLightbox(collagePhotos, collagePhotos[2])}
                        className="group relative block w-full overflow-hidden rounded-3xl bg-slate-200 shadow-card"
                      >
                        <img
                          src={collagePhotos[2].thumbnailUrl || collagePhotos[2].publishedUrl}
                          alt={collagePhotos[2].title}
                          className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </button>
                    )}
                  </div>
                  <div className="space-y-3 pt-6 sm:space-y-4 sm:pt-10">
                    {collagePhotos[1] && (
                      <button
                        type="button"
                        onClick={() => openLightbox(collagePhotos, collagePhotos[1])}
                        className="group relative block w-full overflow-hidden rounded-3xl bg-slate-200 shadow-card"
                      >
                        <img
                          src={collagePhotos[1].thumbnailUrl || collagePhotos[1].publishedUrl}
                          alt={collagePhotos[1].title}
                          className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </button>
                    )}
                    {collagePhotos[3] && (
                      <button
                        type="button"
                        onClick={() => openLightbox(collagePhotos, collagePhotos[3])}
                        className="group relative block w-full overflow-hidden rounded-3xl bg-slate-200 shadow-editorial"
                      >
                        <img
                          src={collagePhotos[3].thumbnailUrl || collagePhotos[3].publishedUrl}
                          alt={collagePhotos[3].title}
                          className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/75 to-transparent p-4 text-left text-white">
                          <p className="text-[11px] uppercase tracking-wider text-royal-200">
                            {collagePhotos[3].albumTitle}
                          </p>
                          <p className="font-serif text-sm font-semibold line-clamp-1">
                            {collagePhotos[3].title}
                          </p>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Clean Archival Yearbook Frame when no approved photos have been published yet */
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-4">
                    <div className="flex aspect-[4/5] flex-col justify-between rounded-3xl bg-gradient-to-br from-royal-900 via-royal-800 to-navy-900 p-6 text-white shadow-editorial">
                      <span className="inline-flex w-fit rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-royal-100">
                        Yearbook Frame
                      </span>
                      <div>
                        <p className="font-serif text-2xl font-semibold">Graduation Day</p>
                        <p className="mt-1 text-xs text-royal-200">
                          Approved Batch 2023 photos will illuminate this collage.
                        </p>
                      </div>
                    </div>
                    <div className="flex aspect-[4/3] flex-col justify-end rounded-3xl border border-royal-100 bg-white p-5 shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-wider text-royal-700">
                        2017 – 2023
                      </p>
                      <p className="mt-1 font-serif text-lg font-semibold text-navy-900">
                        Campus &amp; Classroom Days
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4 pt-8">
                    <div className="flex aspect-[4/3] flex-col justify-end rounded-3xl border border-royal-100 bg-royal-50/90 p-5 shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-wider text-royal-700">
                        Kiangan, Ifugao
                      </p>
                      <p className="mt-1 font-serif text-lg font-semibold text-navy-900">
                        Saint Joseph School of Kiangan Inc.
                      </p>
                    </div>
                    <div className="flex aspect-[4/5] flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-editorial">
                      <Camera className="h-7 w-7 text-royal-700" />
                      <div>
                        <p className="font-serif text-xl font-semibold text-navy-900">
                          Be the First to Share
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                          Placeholder archival frame — real approved photographs submitted by
                          verified batchmates appear here automatically.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ON THIS DAY (shown automatically when approved photos match today's date)
         ===================================================================== */}
      {onThisDayPhotos.length > 0 && (
        <section className="border-b border-slate-200/70 bg-royal-950 py-12 text-white">
          <div className="container-archive">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-royal-300">
                  <Calendar className="h-4 w-4" />
                  On This Day in Batch 2023 History
                </p>
                <h2 className="mt-2 font-serif text-2xl font-bold sm:text-3xl">
                  Remembering {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                </h2>
              </div>
              <Link
                to="/memories"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-200 hover:text-white"
              >
                Explore All Memories <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {onThisDayPhotos.slice(0, 4).map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => openLightbox(onThisDayPhotos, photo)}
                  className="group overflow-hidden rounded-2xl bg-navy-900 text-left ring-1 ring-white/10 transition hover:ring-royal-400"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={photo.thumbnailUrl || photo.publishedUrl}
                      alt={photo.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-semibold text-royal-300">
                      {formatDisplayDate(photo.eventDate)}
                    </p>
                    <p className="mt-1 font-serif text-base font-semibold text-white line-clamp-1">
                      {photo.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          FEATURED MEMORIES
         ===================================================================== */}
      <section className="container-archive py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
              Curated Highlights
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-4xl">
              {settings?.homepageContent?.featuredSectionTitle || 'Featured Memories'}
            </h2>
          </div>
          <Link
            to="/memories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-800 hover:text-royal-950"
          >
            <span>View All Memories</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-3xl bg-slate-200 lg:col-span-7" />
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          </div>
        ) : featuredLead ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Large Lead Featured Photo */}
            <article
              onClick={() => openLightbox(featuredPhotos, featuredLead)}
              className="group relative flex min-h-[380px] cursor-pointer flex-col justify-end overflow-hidden rounded-3xl bg-navy-900 shadow-editorial lg:col-span-7"
            >
              <img
                src={featuredLead.publishedUrl || featuredLead.thumbnailUrl}
                alt={featuredLead.title}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-transparent" />
              <div className="relative p-6 text-white sm:p-8">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-royal-600/90 px-3 py-1 font-semibold">
                    <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                    Featured Memory
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 font-medium backdrop-blur-sm">
                    {featuredLead.albumTitle}
                  </span>
                  {featuredLead.eventYear && (
                    <span className="text-royal-200">{featuredLead.eventYear}</span>
                  )}
                </div>
                <h3 className="mt-3 font-serif text-2xl font-bold sm:text-3xl">
                  {featuredLead.title}
                </h3>
                {featuredLead.caption && (
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200 line-clamp-2">
                    {featuredLead.caption}
                  </p>
                )}
              </div>
            </article>

            {/* Secondary Featured Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
              {featuredSecondary.map((photo) => (
                <article
                  key={photo.id}
                  onClick={() => openLightbox(featuredPhotos, photo)}
                  className="group relative flex min-h-[185px] cursor-pointer flex-col justify-end overflow-hidden rounded-2xl bg-navy-900 shadow-card"
                >
                  <img
                    src={photo.thumbnailUrl || photo.publishedUrl}
                    alt={photo.title}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent" />
                  <div className="relative p-4 text-white">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-royal-200">
                      {photo.albumTitle} {photo.eventYear ? `• ${photo.eventYear}` : ''}
                    </p>
                    <h4 className="mt-1 font-serif text-base font-semibold leading-snug line-clamp-2">
                      {photo.title}
                    </h4>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8">
            <EmptyState
              icon={Star}
              title="Featured Memories Await"
              description="Once Batch 2023 photographs are submitted and approved by an administrator, selected highlights will be showcased right here."
              action={
                <Link to={contributeHref} className="btn-primary">
                  <Upload className="h-4 w-4" />
                  <span>Contribute the First Memory</span>
                </Link>
              }
            />
          </div>
        )}
      </section>

      {/* =====================================================================
          OUR JOURNEY TIMELINE
         ===================================================================== */}
      <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
        <div className="container-archive">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
                Chronicle of Batch 2023
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-4xl">
                Our Journey Through the Years
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                From our first Junior High School days in Kiangan to graduation day and every
                reunion since—walk through each chapter of our shared story.
              </p>
            </div>
            <Link to="/yearbook" className="btn-secondary">
              <BookOpen className="h-4 w-4" />
              <span>Open Digital Yearbook</span>
            </Link>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {JOURNEY_CHAPTERS.map((chapter) => {
              const linkedAlbum = albumsMap[chapter.albumId];
              return (
                <Link
                  key={chapter.id}
                  to={`/albums/${chapter.albumId}`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-archive-bg p-6 transition-all duration-300 hover:-translate-y-1 hover:border-royal-300 hover:bg-white hover:shadow-card-hover"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-royal-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-royal-900">
                        {chapter.era}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {chapter.period}
                      </span>
                    </div>
                    <h3 className="mt-4 font-serif text-xl font-bold text-navy-900 transition-colors group-hover:text-royal-800">
                      {chapter.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {chapter.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-200/80 pt-4 text-xs font-semibold text-royal-800">
                    <span>
                      {linkedAlbum
                        ? `${linkedAlbum.photoCount || 0} memories preserved`
                        : 'Explore album'}
                    </span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          LATEST MEMORIES MASONRY GRID
         ===================================================================== */}
      <section className="container-archive py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
              Recently Added to the Archive
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-4xl">
              Latest Memories
            </h2>
          </div>
          <Link
            to="/memories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-800 hover:text-royal-950"
          >
            <span>Browse Full Gallery</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          ) : latestPhotos.length > 0 ? (
            <div className="masonry-grid">
              {latestPhotos.map((photo) => (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  showFeaturedBadge
                  onSelect={(p) => openLightbox(latestPhotos, p)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Camera}
              title="Our Digital Gallery Is Ready"
              description="No approved photographs have been published yet. Approved batchmates can submit school memories for administrator review."
              action={
                <Link to={contributeHref} className="btn-primary">
                  <Upload className="h-4 w-4" />
                  <span>Submit a Photograph</span>
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* =====================================================================
          EDITORIAL QUOTE & CONTRIBUTE BANNER
         ===================================================================== */}
      <section className="container-archive pb-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-royal-950 via-royal-900 to-navy-900 px-6 py-12 text-center text-white shadow-editorial sm:px-12 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-royal-200">
            {SCHOOL_INFO.schoolName} • {SCHOOL_INFO.batch}
          </p>
          <blockquote className="mx-auto mt-5 max-w-3xl font-serif text-2xl font-medium italic leading-relaxed text-white sm:text-3xl">
            &ldquo;{settings?.homepageContent?.featuredQuote}&rdquo;
          </blockquote>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={contributeHref}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-royal-950 shadow-sm transition hover:bg-royal-50"
            >
              <Upload className="h-4 w-4" />
              <span>Contribute Your Photos</span>
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              <span>About Batch 2023</span>
            </Link>
          </div>
        </div>
      </section>

      <PhotoLightbox
        photos={lightboxState.photos}
        currentIndex={lightboxState.index}
        onClose={() => setLightboxState({ photos: [], index: -1 })}
        onNavigate={(index) => setLightboxState((prev) => ({ ...prev, index }))}
      />
    </div>
  );
}
