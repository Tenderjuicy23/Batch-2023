import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Images,
  Clock,
  XCircle,
  FolderOpen,
  UserCheck,
  ArrowRight,
  MessageSquareText,
} from 'lucide-react';
import { fetchAdminPhotos, fetchAllCorrectionRequests } from '../../services/photoService';
import { fetchAlbums } from '../../services/albumService';
import { fetchAdminUsers } from '../../services/userService';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDisplayDate } from '../../utils/imageUtils';
import { SUBMISSION_STATUS, ACCOUNT_STATUS } from '../../config/constants';

export default function AdminOverviewPage() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    pendingUsers: 0,
    approvedPhotos: 0,
    pendingPhotos: 0,
    rejectedPhotos: 0,
    totalAlbums: 0,
    openCorrections: 0,
  });
  const [recentUploads, setRecentUploads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadStats() {
      setLoading(true);
      try {
        const [users, albums, allPhotos, openCorrections] = await Promise.all([
          fetchAdminUsers('all').catch(() => []),
          fetchAlbums().catch(() => []),
          fetchAdminPhotos('all', 200).catch(() => []),
          fetchAllCorrectionRequests('open').catch(() => []),
        ]);

        if (!active) return;

        const pendingUsers = users.filter((u) => u.accountStatus === ACCOUNT_STATUS.PENDING).length;
        const approvedPhotos = allPhotos.filter((p) => p.submissionStatus === SUBMISSION_STATUS.APPROVED).length;
        const pendingPhotos = allPhotos.filter(
          (p) =>
            p.submissionStatus === SUBMISSION_STATUS.PENDING ||
            p.submissionStatus === SUBMISSION_STATUS.PROCESSING
        ).length;
        const rejectedPhotos = allPhotos.filter((p) => p.submissionStatus === SUBMISSION_STATUS.REJECTED).length;

        setStats({
          totalUsers: users.length,
          pendingUsers,
          approvedPhotos,
          pendingPhotos,
          rejectedPhotos,
          totalAlbums: albums.length,
          openCorrections: openCorrections.length,
        });
        setRecentUploads(allPhotos.slice(0, 8));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStats();
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      label: 'Pending Photo Reviews',
      value: stats.pendingPhotos,
      icon: Clock,
      accent: 'text-amber-700 bg-amber-50',
      to: '/admin/moderation',
    },
    {
      label: 'Approved Photographs',
      value: stats.approvedPhotos,
      icon: Images,
      accent: 'text-emerald-700 bg-emerald-50',
      to: '/admin/photos',
    },
    {
      label: 'Rejected Submissions',
      value: stats.rejectedPhotos,
      icon: XCircle,
      accent: 'text-rose-700 bg-rose-50',
      to: '/admin/moderation',
    },
    {
      label: 'Registered Batchmates',
      value: stats.totalUsers,
      icon: Users,
      accent: 'text-royal-800 bg-royal-50',
      to: '/admin/users',
    },
    {
      label: 'Pending Account Requests',
      value: stats.pendingUsers,
      icon: UserCheck,
      accent: 'text-indigo-700 bg-indigo-50',
      to: '/admin/users',
    },
    {
      label: 'Total Albums',
      value: stats.totalAlbums,
      icon: FolderOpen,
      accent: 'text-sky-700 bg-sky-50',
      to: '/admin/albums',
    },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="card-archive group flex items-center justify-between p-5 hover:border-royal-200 hover:shadow-card-hover"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="mt-2 font-serif text-3xl font-bold text-navy-900">
                  {loading ? '—' : card.value}
                </p>
              </div>
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${card.accent}`}>
                <Icon className="h-6 w-6" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Action Alerts */}
      {(stats.pendingPhotos > 0 || stats.pendingUsers > 0 || stats.openCorrections > 0) && (
        <div className="rounded-2xl border border-royal-200 bg-royal-50/70 p-5">
          <h2 className="font-sans text-sm font-bold text-royal-950">Needs Attention</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {stats.pendingPhotos > 0 && (
              <Link to="/admin/moderation" className="btn-primary py-2 text-xs">
                Review {stats.pendingPhotos} Pending Photo{stats.pendingPhotos > 1 ? 's' : ''}
              </Link>
            )}
            {stats.pendingUsers > 0 && (
              <Link to="/admin/users" className="btn-secondary py-2 text-xs">
                Approve {stats.pendingUsers} Account Request{stats.pendingUsers > 1 ? 's' : ''}
              </Link>
            )}
            {stats.openCorrections > 0 && (
              <Link to="/admin/corrections" className="btn-secondary py-2 text-xs">
                <MessageSquareText className="h-3.5 w-3.5" />
                {stats.openCorrections} Open Correction{stats.openCorrections > 1 ? 's' : ''}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Recent Uploads */}
      <section className="card-archive overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-navy-900">Recent Uploads</h2>
          <Link
            to="/admin/moderation"
            className="inline-flex items-center gap-1 text-xs font-semibold text-royal-800 hover:underline"
          >
            <span>Open Moderation Queue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Title</th>
                <th className="px-6 py-3">Album</th>
                <th className="px-6 py-3">Submitted By</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Loading recent submissions…
                  </td>
                </tr>
              ) : recentUploads.length > 0 ? (
                recentUploads.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-navy-900">{item.title}</td>
                    <td className="px-6 py-3.5 text-slate-600">{item.albumTitle}</td>
                    <td className="px-6 py-3.5 text-slate-600">{item.submittedByName}</td>
                    <td className="px-6 py-3.5 text-xs text-slate-500">
                      {formatDisplayDate(item.createdAt) || '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={item.submissionStatus} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No photograph submissions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
