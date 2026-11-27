import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { SCHOOL_INFO } from '../../config/constants';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="container-archive py-14">
        <div className="grid gap-10 md:grid-cols-12">
          {/* School & Batch Identity */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-sm">
                <img
                  src="/sjski-logo.png"
                  alt="Saint Joseph School of Kiangan Inc. Seal"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="font-serif text-lg font-bold text-white">
                  {SCHOOL_INFO.batch} — Our Memories, Our Story
                </p>
                <p className="text-xs tracking-wide text-royal-300">
                  {SCHOOL_INFO.schoolName}
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              A shared digital yearbook preserving the photographs, milestones, and lifelong
              friendships of Saint Joseph School of Kiangan Inc. Batch 2023.
            </p>
            <p className="mt-3 text-xs text-slate-500">{SCHOOL_INFO.location}</p>
          </div>

          {/* Explore */}
          <div className="md:col-span-3">
            <h4 className="font-sans text-xs font-semibold uppercase tracking-widest text-royal-300">
              Explore Archive
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/memories" className="transition hover:text-white">
                  Browse Memories
                </Link>
              </li>
              <li>
                <Link to="/albums" className="transition hover:text-white">
                  Photo Albums
                </Link>
              </li>
              <li>
                <Link to="/yearbook" className="transition hover:text-white">
                  Digital Yearbook &amp; Timeline
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-white">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Batchmates & Policies */}
          <div className="md:col-span-4">
            <h4 className="font-sans text-xs font-semibold uppercase tracking-widest text-royal-300">
              Contribute &amp; Privacy
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/dashboard/upload" className="transition hover:text-white">
                  Contribute Photos
                </Link>
              </li>
              <li>
                <Link to="/register" className="transition hover:text-white">
                  Batchmate Registration
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="transition hover:text-white">
                  Privacy Policy &amp; Archive Guidelines
                </Link>
              </li>
            </ul>
            <p className="mt-4 rounded-xl border border-slate-800 bg-navy-900/70 p-3 text-xs leading-relaxed text-slate-400">
              Published photographs are publicly viewable by anyone with the link and may be saved
              by visitors. All submissions are reviewed by Batch 2023 administrators prior to
              publication.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy; {year} {SCHOOL_INFO.schoolName} — {SCHOOL_INFO.batch}. All rights reserved.
          </p>
          <p className="inline-flex items-center gap-1.5 text-slate-400">
            Preserved with <Heart className="h-3.5 w-3.5 fill-royal-400 text-royal-400" /> for
            Batch 2023
          </p>
        </div>
      </div>
    </footer>
  );
}
