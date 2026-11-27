import { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { fetchActivityLogs } from '../../services/userService';
import EmptyState from '../../components/common/EmptyState';

function formatLogTimestamp(ts) {
  if (!ts) return '—';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchActivityLogs(120)
      .then(setLogs)
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-navy-900">Administrative Activity Logs</h2>
        <p className="mt-1 text-sm text-slate-600">
          Server-timestamped audit trail of account approvals, photo moderation, deletions, album
          updates, and settings changes.
        </p>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-14 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      ) : logs.length > 0 ? (
        <div className="card-archive overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Admin</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Target</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                      {formatLogTimestamp(log.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-medium text-navy-900">
                      {log.adminName || log.adminId}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className="rounded-full bg-royal-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-royal-900">
                        {log.action}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-500">
                      {log.targetId}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {log.details ? JSON.stringify(log.details) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title="No Administrative Activity Logged Yet"
          description="Every approval, rejection, deletion, and album update performed by an administrator is automatically recorded here."
        />
      )}
    </div>
  );
}
