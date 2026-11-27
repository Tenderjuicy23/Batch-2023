import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Search, Lock } from 'lucide-react';
import { fetchPublicBatchmates } from '../../services/userService';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import EmptyState from '../../components/common/EmptyState';

export default function DirectoryPage() {
  const { settings, loading: settingsLoading } = useSiteSettings();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  const enabled = settings?.gallerySettings?.enablePublicDirectory;

  useEffect(() => {
    if (settingsLoading) return;
    if (!enabled) {
      setLoading(false);
      return;
    }

    fetchPublicBatchmates()
      .then(setMembers)
      .catch(() => setMembers([]))
      .finally(() => setLoading(false));
  }, [enabled, settingsLoading]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName?.toLowerCase().includes(q) || (m.bio || '').toLowerCase().includes(q)
    );
  }, [members, query]);

  if (!settingsLoading && !enabled) {
    return (
      <div className="container-archive py-16">
        <EmptyState
          icon={Lock}
          title="Batchmate Directory Is Currently Private"
          description="Administrators have disabled the public batchmate directory. You can still browse all published photographs and albums."
          action={
            <Link to="/memories" className="btn-primary">
              Browse Memories
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-archive py-10 sm:py-14">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
            Saint Joseph School of Kiangan Inc.
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-5xl">
            Batch 2023 Directory
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Meet verified Batch 2023 classmates who chose to be featured in our digital yearbook
            directory. Email addresses and private account details are never shown publicly.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search batchmate name…"
            className="input-archive pl-10"
          />
        </div>
      </div>

      <div className="mt-10">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-44 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((member) => (
              <div
                key={member.id}
                className="card-archive flex items-start gap-4 p-5 hover:border-royal-200 hover:shadow-card-hover"
              >
                {member.profilePicture ? (
                  <img
                    src={member.profilePicture}
                    alt={member.fullName}
                    className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-2 ring-royal-100"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-royal-900 font-serif text-xl font-bold text-white">
                    {(member.fullName || 'B').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-serif text-lg font-semibold text-navy-900">
                    {member.fullName}
                  </h3>
                  <p className="text-xs font-semibold uppercase tracking-wider text-royal-700">
                    Batch {member.batch || '2023'}
                  </p>
                  {member.bio ? (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-3">
                      {member.bio}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs italic text-slate-400">
                      Proud alumnus of Saint Joseph School of Kiangan Inc.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title="No Batchmates Listed Yet"
            description="Approved Batch 2023 members who enable directory visibility in their profile will appear here."
          />
        )}
      </div>
    </div>
  );
}
