import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserPlus,
  Upload,
  AlertCircle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { registerBatchmate } from '../../services/authService';
import { UPLOAD_CONFIG, SCHOOL_INFO } from '../../config/constants';
import { validateImageFile } from '../../utils/imageUtils';

export default function RegisterPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [bio, setBio] = useState('');
  const [showInDirectory, setShowInDirectory] = useState(true);
  const [profileFile, setProfileFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageFile(file, UPLOAD_CONFIG.maxProfileSizeBytes);
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setError('');
    setProfileFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError('Please enter your full name so administrators can verify you as a batchmate.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await registerBatchmate({
        fullName,
        email,
        password,
        bio,
        profileFile,
        showInDirectory,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Try signing in instead.');
      } else if (code === 'auth/weak-password') {
        setError('Please choose a stronger password (at least 8 characters).');
      } else {
        setError(err.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-archive py-12 sm:py-16">
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-7 shadow-editorial sm:p-10">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-white p-1 shadow-sm ring-1 ring-royal-100">
            <img
              src="/sjski-logo.png"
              alt="Saint Joseph School of Kiangan Inc. Seal"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-bold text-navy-900 sm:text-3xl">
            Request Batchmate Account
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Join {SCHOOL_INFO.batch} ({SCHOOL_INFO.shortSchoolName}) to submit photographs to our
            digital yearbook.
          </p>
        </div>

        {/* Approval Policy Notice */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-royal-200 bg-royal-50/70 p-4 text-xs leading-relaxed text-royal-950 sm:text-sm">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-royal-700" />
          <div>
            <strong>Administrator Verification Required:</strong> New accounts start with{' '}
            <span className="font-semibold">Pending Approval</span> status. Once a Batch 2023
            administrator confirms your registration, you will be able to upload memories for
            moderation.
          </div>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 sm:text-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Optional Profile Picture */}
          <div className="flex items-center gap-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Profile preview"
                className="h-16 w-16 rounded-2xl object-cover ring-2 ring-royal-100"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 font-serif text-xl font-bold text-slate-400">
                {fullName ? fullName.charAt(0).toUpperCase() : '?'}
              </div>
            )}
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy-900 shadow-sm hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-royal-700" />
                <span>Optional Profile Photo</span>
                <input
                  type="file"
                  accept={UPLOAD_CONFIG.acceptedExtensions}
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </label>
              <p className="mt-1 text-[11px] text-slate-500">JPG, PNG, or WebP up to 2 MB.</p>
            </div>
          </div>

          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-name"
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Maria Clara Reyes"
              className="input-archive mt-1.5"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Use your real name so our Batch 2023 admins can recognize and approve you quickly.
            </p>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-archive mt-1.5"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Kept strictly private — never displayed on the public website.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="input-archive mt-1.5"
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700">
                Confirm Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="reg-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="input-archive mt-1.5"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-bio" className="block text-xs font-semibold text-slate-700">
              Short Introduction (Optional)
            </label>
            <textarea
              id="reg-bio"
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your section, favorite SJSKI memory, or what you're up to now…"
              className="input-archive mt-1.5"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600 sm:text-sm">
            <input
              type="checkbox"
              checked={showInDirectory}
              onChange={(e) => setShowInDirectory(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-royal-800 focus:ring-royal-500"
            />
            <span>
              List my name, optional photo, and introduction in the public Batch 2023 directory once
              my account is approved.
            </span>
          </label>

          <button type="submit" disabled={loading} className="btn-primary w-full justify-center">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Submitting Registration…</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                <span>Submit Registration Request</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-7 border-t border-slate-100 pt-6 text-center text-sm text-slate-600">
          Already have a Batch 2023 account?{' '}
          <Link to="/login" className="font-semibold text-royal-800 hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
