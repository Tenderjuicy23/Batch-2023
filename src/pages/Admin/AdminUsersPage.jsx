import { useEffect, useState, useCallback } from 'react';
import {
  UserCheck,
  Ban,
  Shield,
  CheckCircle2,
  AlertCircle,
  Users,
  RotateCcw,
} from 'lucide-react';
import {
  fetchAdminUsers,
  approveUserAccount,
  updateUserAccount,
} from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import { ACCOUNT_STATUS } from '../../config/constants';
import { formatDisplayDate } from '../../utils/imageUtils';

export default function AdminUsersPage() {
  const { firebaseUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState(null);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [confirmState, setConfirmState] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminUsers(filter);
      setUsers(list);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleApprove = async (user) => {
    setBusyUid(user.uid);
    setBanner({ type: '', text: '' });
    try {
      await approveUserAccount(user.uid);
      setBanner({ type: 'success', text: `${user.fullName} has been approved as a contributor.` });
      await loadUsers();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not approve user.' });
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    const { user, accountStatus, role, successText } = confirmState;
    setBusyUid(user.uid);
    setBanner({ type: '', text: '' });
    try {
      await updateUserAccount({ targetUid: user.uid, accountStatus, role });
      setConfirmState(null);
      setBanner({ type: 'success', text: successText });
      await loadUsers();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Account update failed.' });
    } finally {
      setBusyUid(null);
    }
  };

  const tabs = [
    { key: 'all', label: 'All Accounts' },
    { key: ACCOUNT_STATUS.PENDING, label: 'Pending Approval' },
    { key: ACCOUNT_STATUS.APPROVED, label: 'Approved' },
    { key: ACCOUNT_STATUS.SUSPENDED, label: 'Suspended' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-navy-900">User Management</h2>
        <p className="mt-1 text-sm text-slate-600">
          Verify Batch 2023 registration requests, manage contributor privileges, and suspend
          unauthorized accounts.
        </p>
      </div>

      {banner.text && (
        <div
          className={`flex items-center gap-2 rounded-2xl border p-4 text-sm ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {banner.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              filter === tab.key
                ? 'bg-royal-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : users.length > 0 ? (
        <div className="space-y-3">
          {users.map((user) => {
            const isSelf = user.uid === firebaseUser?.uid;
            const isBusy = busyUid === user.uid;
            return (
              <div
                key={user.uid}
                className="card-archive flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3.5">
                  {user.profilePicture ? (
                    <img
                      src={user.profilePicture}
                      alt={user.fullName}
                      className="h-12 w-12 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-royal-100 font-serif text-lg font-bold text-royal-900">
                      {(user.fullName || 'B').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-navy-900">{user.fullName}</h3>
                      {isSelf && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                          You
                        </span>
                      )}
                      <StatusBadge status={user.accountStatus} />
                      <StatusBadge status={user.role} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {user.email} • Joined {formatDisplayDate(user.createdAt) || 'recently'}
                    </p>
                    {user.bio && (
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{user.bio}</p>
                    )}
                  </div>
                </div>

                {!isSelf && (
                  <div className="flex flex-wrap items-center gap-2">
                    {user.accountStatus === ACCOUNT_STATUS.PENDING && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(user)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}

                    {user.accountStatus === ACCOUNT_STATUS.SUSPENDED && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setConfirmState({
                            user,
                            accountStatus: ACCOUNT_STATUS.APPROVED,
                            role: user.role,
                            title: `Reactivate ${user.fullName}?`,
                            message: 'This restores their approved Batch 2023 account privileges.',
                            confirmLabel: 'Reactivate Account',
                            variant: 'primary',
                            successText: `${user.fullName}'s account has been reactivated.`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-royal-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-royal-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                      </button>
                    )}

                    {user.accountStatus === ACCOUNT_STATUS.APPROVED && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            setConfirmState({
                              user,
                              accountStatus: ACCOUNT_STATUS.APPROVED,
                              role: user.role === 'admin' ? 'contributor' : 'admin',
                              title:
                                user.role === 'admin'
                                  ? `Demote ${user.fullName} to Batchmate?`
                                  : `Promote ${user.fullName} to Administrator?`,
                              message:
                                user.role === 'admin'
                                  ? 'They will lose access to the Admin Dashboard and moderation controls.'
                                  : 'Administrators can approve photos, manage albums, and approve batchmate accounts.',
                              confirmLabel:
                                user.role === 'admin' ? 'Demote Role' : 'Promote to Admin',
                              variant: 'primary',
                              successText: `${user.fullName}'s role was updated.`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-3.5 py-1.5 text-xs font-semibold text-royal-900 hover:bg-royal-100"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          {user.role === 'admin' ? 'Make Contributor' : 'Make Admin'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            setConfirmState({
                              user,
                              accountStatus: ACCOUNT_STATUS.SUSPENDED,
                              role: 'contributor',
                              title: `Suspend ${user.fullName}?`,
                              message:
                                'Suspended users cannot upload photos, access admin tools, or appear in the public directory.',
                              confirmLabel: 'Suspend Account',
                              variant: 'danger',
                              successText: `${user.fullName} has been suspended.`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Ban className="h-3.5 w-3.5" /> Suspend
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="No Accounts in This View"
          description="Registered batchmate accounts matching this filter will appear here."
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        variant={confirmState?.variant || 'primary'}
        loading={busyUid === confirmState?.user?.uid}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
