import { Link } from 'react-router-dom';
import { ShieldCheck, Camera, Users, BookOpen, Upload, ArrowRight } from 'lucide-react';
import { SCHOOL_INFO } from '../../config/constants';

export default function AboutPage() {
  return (
    <div className="container-archive py-12 sm:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
          {SCHOOL_INFO.schoolName}
        </p>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy-900 sm:text-5xl">
          Preserving the Spirit of Batch 2023
        </h1>
        <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
          &ldquo;Batch 2023 — Our Memories, Our Story&rdquo; is a dedicated digital yearbook and
          photography archive created to safeguard the moments, faces, and milestones we lived
          together in Kiangan, Ifugao.
        </p>
      </div>

      {/* Pillars */}
      <div className="mt-14 grid gap-6 md:grid-cols-3">
        <div className="card-archive p-7">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-royal-50 text-royal-800">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-serif text-xl font-bold text-navy-900">
            A Shared Digital Yearbook
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Unlike noisy social media feeds where memories get buried in hours, this archive is
            designed like a lasting keepsake—open for batchmates, teachers, and families to visit
            anytime without needing an account.
          </p>
        </div>

        <div className="card-archive p-7">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-royal-50 text-royal-800">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-serif text-xl font-bold text-navy-900">
            Verified Batchmate Contributions
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Any Batch 2023 member can register for a contributor account. Once verified and approved
            by an administrator, batchmates can submit school photographs, captions, and event dates
            into our growing collection.
          </p>
        </div>

        <div className="card-archive p-7">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-royal-50 text-royal-800">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-serif text-xl font-bold text-navy-900">
            Thoughtful Curation &amp; Care
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Every submitted photograph is held privately in moderation until reviewed and approved
            by an administrator—keeping our gallery respectful, well-organized, and authentic.
          </p>
        </div>
      </div>

      {/* How It Works */}
      <div className="mt-14 rounded-3xl border border-slate-200 bg-white p-8 shadow-card sm:p-12">
        <h2 className="font-serif text-2xl font-bold text-navy-900 sm:text-3xl">
          How Memories Are Preserved
        </h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
              1
            </span>
            <h3 className="mt-3 font-sans text-base font-bold text-navy-900">
              Register &amp; Get Verified
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Create a Batch 2023 contributor account. An administrator reviews your request to
              confirm you are a batchmate.
            </p>
          </div>
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
              2
            </span>
            <h3 className="mt-3 font-sans text-base font-bold text-navy-900">
              Upload Your Photographs
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Choose an album, add a title, caption, and approximate date. Uploads stay private in
              the review queue until checked.
            </p>
          </div>
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-royal-900 text-xs font-bold text-white">
              3
            </span>
            <h3 className="mt-3 font-sans text-base font-bold text-navy-900">
              Published for Everyone
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Once approved, our server optimizes your photo and publishes it into our public
              yearbook gallery for Batch 2023 to treasure.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-8">
          <Link to="/memories" className="btn-primary">
            <Camera className="h-4 w-4" />
            <span>Explore Gallery</span>
          </Link>
          <Link to="/register" className="btn-secondary">
            <Upload className="h-4 w-4" />
            <span>Become a Contributor</span>
          </Link>
          <Link
            to="/privacy"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-royal-800 hover:underline"
          >
            Read Privacy Policy <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
