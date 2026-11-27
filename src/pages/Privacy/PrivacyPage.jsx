import { Shield, Eye, Lock, FileCheck2 } from 'lucide-react';
import { SCHOOL_INFO } from '../../config/constants';

export default function PrivacyPage() {
  return (
    <div className="container-archive py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
          Archive Guidelines &amp; Transparency
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-navy-900">
          Privacy Policy &amp; Notice
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          Applies to {SCHOOL_INFO.siteName} ({SCHOOL_INFO.schoolName})
        </p>

        <div className="mt-8 space-y-6">
          <section className="card-archive p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Eye className="h-5 w-5 text-royal-700" />
              <h2 className="font-serif text-xl font-bold text-navy-900">
                1. Public Visibility of Published Photographs
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              This website is a <strong>public digital yearbook</strong>. Once a submitted
              photograph is reviewed and approved by a Batch 2023 administrator, it is published to
              our public gallery and albums where anyone with the website URL can view it without
              signing in.
            </p>
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
              <strong>Important Notice:</strong> Because published photographs are publicly
              accessible on the internet, website visitors may view, download (when enabled), copy,
              or take screenshots of published images. No website can technically guarantee absolute
              prevention of saving or screenshotting public images. Please submit only school
              memories appropriate for public viewing.
            </p>
          </section>

          <section className="card-archive p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Lock className="h-5 w-5 text-royal-700" />
              <h2 className="font-serif text-xl font-bold text-navy-900">
                2. What Remains Strictly Private
              </h2>
            </div>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
              <li>
                <strong>Pending &amp; Rejected Submissions:</strong> Stored in isolated private
                storage accessible only to the submitting batchmate and authorized administrators.
                Unapproved photos are never included in public galleries or search queries.
              </li>
              <li>
                <strong>Email Addresses &amp; Account Records:</strong> Contributor email addresses,
                passwords, account approval history, and administrative logs are never displayed
                publicly.
              </li>
              <li>
                <strong>Optional Batchmate Directory:</strong> Only approved contributors who
                explicitly enable directory visibility appear in the public directory, showing only
                their name, optional photo, and short introduction.
              </li>
              <li>
                <strong>Moderation Notes &amp; Saved Favorites:</strong> Administrative moderation
                notes and each contributor&rsquo;s private favorite photos are never exposed to the
                public.
              </li>
            </ul>
          </section>

          <section className="card-archive p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <FileCheck2 className="h-5 w-5 text-royal-700" />
              <h2 className="font-serif text-xl font-bold text-navy-900">
                3. Corrections &amp; Removal Requests
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Registered contributors may submit correction requests directly from their{' '}
              <strong>My Contributions</strong> dashboard for any published photograph they
              uploaded. If any batchmate, parent, or featured individual wishes to have a published
              photograph corrected or removed, please contact the Batch 2023 website administrators
              and the image will be promptly reviewed and removed from public storage if warranted.
            </p>
          </section>

          <section className="card-archive p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Shield className="h-5 w-5 text-royal-700" />
              <h2 className="font-serif text-xl font-bold text-navy-900">
                4. Security &amp; Backend Enforcement
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              All permissions, account approvals, file type/size checks, and moderation workflows
              are enforced on Firebase backend services through strict Cloud Firestore Security
              Rules, Firebase Storage Security Rules, and server-side Cloud Functions.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
