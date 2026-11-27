import { Navigate, useLocation, Link } from 'react-router-dom';
import { Clock, ShieldAlert, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function FullPageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-royal-900">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm font-medium text-slate-600">Verifying session…</p>
      </div>
    </div>
  );
}

/**
 * Protects contributor routes (Dashboard, Upload, My Contributions).
 * Visitors are redirected to /login.
 * Pending or suspended batchmates see a clear status explanation and CANNOT upload.
 */
export function ProtectedContributorRoute({ children, requireApproved = false }) {
  const { loading, isAuthenticated, isApproved, isPending, isSuspended, profile, logout } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireApproved && !isApproved) {
    return (
      <div className="container-archive py-16">
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
              isSuspended ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {isSuspended ? <ShieldAlert className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
          </div>
          <h2 className="mt-5 font-serif text-2xl font-bold text-navy-900">
            {isSuspended ? 'Account Suspended' : 'Registration Pending Approval'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {isSuspended
              ? 'Your contributor account is currently suspended. Please contact a Batch 2023 administrator if you believe this is an error.'
              : `Thank you for registering, ${profile?.fullName || 'batchmate'}! To protect our Batch 2023 yearbook, an administrator verifies every new registration before photo uploads are enabled.`}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to="/memories" className="btn-primary">
              Browse Published Memories
            </Link>
            {isPending && (
              <Link to="/dashboard" className="btn-secondary">
                View Account Status
              </Link>
            )}
            <button type="button" onClick={logout} className="btn-ghost">
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

/**
 * Protects administrator routes (/admin/*).
 * Only approved accounts with role === 'admin' can access.
 */
export function ProtectedAdminRoute({ children }) {
  const { loading, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}
