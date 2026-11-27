import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Images,
  Clock,
  CheckCircle2,
  XCircle,
  Edit3,
  Save,
  ShieldAlert,
  ArrowRight,
  Camera,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchUserSubmissions } from '../../services/photoService';
import { updateOwnProfile } from '../../services/authService';
import StatusBadge from '../../components/common/StatusBadge';
import NotificationPreferencesCard from '../../components/pwa/NotificationPreferencesCard';
import { UPLOAD_CONFIG, SUBMISSION_STATUS } from '../../config/constants';
import { formatDisplayDate } from '../../utils/imageUtils';

export default function ContributorDashboardPage() {
  const { firebaseUser, profile, isApproved, isPending, isSuspended, refreshProfile } = useAuth();

  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(true);

  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [showInDirectory, setShowInDirectory] = useState(true);
  const [profileFile, setProfileFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setBio(profile.bio || '');
    setShowInDirectory(Boolean(profile.showInDirectory));
  }, [profile]);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    setLoadingSubs(true);
    fetchUserSubmissions(firebaseUser.uid)
      .then(setSubmissions)
      .catch(() => setSubmissions([]))
      .finally(() => setLoadingSubs(false));
  }, [firebaseUser?.uid]);

  const stats = useMemo(() => {
    return submissions.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.submissionStatus === SUBMISSION_STATUS.PENDING || item.submissionStatus === SUBMISSION_STATUS.PROCESSING) {
          acc.pending += 1;
        } else if (item.submissionStatus === SUBMISSION_STATUS.APPROVED) {
          acc.approved += 1;
        } else if (item.submissionStatus === SUBMISSION_STATUS.REJECTED) {
          acc.rejected += 1;
        }
        return acc;
      },
      { total: 0, pending: 0, approved: 0, rejected: 0 }
    );
  }, [submissions]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileMessage('');
    setSavingProfile(true);
    try {
      await updateOwnProfile(firebaseUser.uid, {
        fullName,
        bio,
        showInDirectory,
        profileFile,
      });
      await refreshProfile(firebaseUser.uid);
      setProfileFile(null);
      setEditingProfile(false);
      setProfileMessage('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="container-archive py-10 sm:py-14">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-br from-royal-950 via-royal-900 to-navy-900 p-7 text-white shadow-editorial sm:p-10 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          {profile?.profilePicture ? (
            <img
              src={profile.profilePicture}
              alt={profile.fullName}
              className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white/30"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 font-serif text-2xl font-bold text-white">
              {(profile?.fullName || 'B').charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-royal-200">
                Batchmate Portal
              </span>
              <StatusBadge status={profile?.accountStatus || 'pending'} />
            </div>
            <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">
              Welcome back, {profile?.fullName || 'Batchmate'}
            </h1>
            <p className="mt-1 text-xs text-royal-200 sm:text-sm">
              Help keep our Saint Joseph School of Kiangan Inc. Batch 2023 yearbook alive.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isApproved && (
            <Link
              to="/dashboard/upload"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-royal-950 shadow-sm transition hover:bg-royal-50"
            >
              <Upload className="h-4 w-4" />
              <span>Upload Photographs</span>
            </Link>
          )}
          <Link
            to="/dashboard/contributions"
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <Images className="h-4 w-4" />
            <span>My Contributions</span>
          </Link>
        </div>
      </div>

      {/* Pending / Suspended Notice */}
      {(isPending || isSuspended) && (
        <div
          className={`mt-6 flex items-start gap-3 rounded-2xl border p-5 text-sm ${
            isSuspended
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {isSuspended ? (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          ) : (
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          )}
          <div>
            <h2 className="font-sans font-bold">
              {isSuspended
                ? 'Your account is currently suspended'
                : 'Your registration is awaiting administrator approval'}
            </h2>
            <p className="mt-1 leading-relaxed">
              {isSuspended
                ? 'Uploading new photographs is disabled while your account is suspended. Please reach out to a Batch 2023 administrator.'
                : 'You can update your profile details below right away. Once a Batch 2023 administrator verifies and approves your account, the Upload Photographs button will unlock automatically.'}
            </p>
          </div>
        </div>
      )}

      {/* Submission Metrics */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-archive p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Submissions</span>
            <Images className="h-4 w-4 text-royal-700" />
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-navy-900">{stats.total}</p>
        </div>

        <div className="card-archive p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Review</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-amber-700">{stats.pending}</p>
        </div>

        <div className="card-archive p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Approved &amp; Live</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-emerald-700">{stats.approved}</p>
        </div>

        <div className="card-archive p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Needs Revision</span>
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-rose-700">{stats.rejected}</p>
        </div>
      </div>

      {/* Main Content Split: Profile + Recent Contributions */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Profile Card */}
        <section className="card-archive p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-navy-900">Your Profile</h2>
            <button
              type="button"
              onClick={() => {
                setEditingProfile((v) => !v);
                setProfileError('');
                setProfileMessage('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{editingProfile ? 'Cancel' : 'Edit Profile'}</span>
            </button>
          </div>

          {profileMessage && (
            <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
              {profileMessage}
            </p>
          )}
          {profileError && (
            <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {profileError}
            </p>
          )}

          {!editingProfile ? (
            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Full Name
                </dt>
                <dd className="mt-1 font-medium text-navy-900">{profile?.fullName}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Email (Private)
                </dt>
                <dd className="mt-1 text-slate-700">{profile?.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Short Introduction
                </dt>
                <dd className="mt-1 leading-relaxed text-slate-600">
                  {profile?.bio || 'No introduction added yet.'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Public Batchmate Directory
                </dt>
                <dd className="mt-1 text-slate-700">
                  {profile?.showInDirectory
                    ? 'Visible (name, photo, and bio only)'
                    : 'Hidden from public directory'}
                </dd>
              </div>
            </dl>
          ) : (
            <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-archive mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Update Profile Photo (Optional)
                </label>
                <input
                  type="file"
                  accept={UPLOAD_CONFIG.acceptedExtensions}
                  onChange={(e) => setProfileFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-royal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-royal-900 hover:file:bg-royal-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Short Introduction
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="input-archive mt-1"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={showInDirectory}
                  onChange={(e) => setShowInDirectory(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-royal-800"
                />
                <span>Show my profile in the Batch 2023 directory (email stays private).</span>
              </label>

              <button type="submit" disabled={savingProfile} className="btn-primary w-full justify-center">
                {savingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </form>
          )}
        </section>

        {/* Recent Contributions */}
        <section className="card-archive p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-navy-900">Recent Submissions</h2>
            <Link
              to="/dashboard/contributions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-royal-800 hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-5">
            {loadingSubs ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : submissions.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {submissions.slice(0, 6).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-navy-900">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.albumTitle} • Submitted {formatDisplayDate(item.createdAt) || 'recently'}
                      </p>
                      {item.submissionStatus === SUBMISSION_STATUS.REJECTED && item.rejectionReason && (
                        <p className="mt-1 text-xs text-rose-600">
                          Reason: {item.rejectionReason}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={item.submissionStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                <Camera className="mx-auto h-8 w-8 text-royal-400" />
                <p className="mt-3 text-sm font-medium text-navy-900">
                  You haven&rsquo;t submitted any photographs yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Share your favorite school moments from Batch 2023!
                </p>
                {isApproved && (
                  <Link to="/dashboard/upload" className="btn-primary mt-4">
                    <Upload className="h-4 w-4" />
                    <span>Upload First Photo</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Optional Web Push Notification Preferences */}
      <div className="mt-8">
        <NotificationPreferencesCard />
      </div>
    </div>
  );
}
