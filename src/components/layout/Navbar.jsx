import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Upload,
  Shield,
  LayoutDashboard,
  LogOut,
  ChevronDown,
  Image as ImageIcon,
  Download,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { usePwa } from '../../context/PwaContext';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { isAuthenticated, isApproved, isAdmin, profile, logout } = useAuth();
  const { settings } = useSiteSettings();
  const { canShowInstallButton, promptInstall } = usePwa();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/memories', label: 'Memories' },
    { to: '/albums', label: 'Albums' },
    { to: '/yearbook', label: 'Yearbook' },
    ...(settings?.gallerySettings?.enablePublicDirectory
      ? [{ to: '/directory', label: 'Batchmates' }]
      : []),
    { to: '/about', label: 'About' },
  ];

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-royal-900 font-semibold' : 'text-slate-600 hover:text-royal-800'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="container-archive flex h-16 items-center justify-between gap-4 sm:h-20">
        {/* Brand Crest */}
        <Link to="/" className="group flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-sm ring-1 ring-royal-100 transition-transform duration-200 group-hover:scale-105">
            <img
              src="/sjski-logo.png"
              alt="Saint Joseph School of Kiangan Inc. Seal"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="leading-tight">
            <span className="block font-serif text-base font-bold tracking-tight text-navy-900 sm:text-lg">
              Batch 2023
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-widest text-royal-700">
              SJSKI Archive
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden items-center gap-3 lg:flex">
          {canShowInstallButton && (
            <button
              type="button"
              onClick={promptInstall}
              className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50/80 px-3.5 py-2 text-xs font-semibold text-royal-900 transition hover:bg-royal-100"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}
          {!isAuthenticated ? (
            <>
              <Link to="/login" className="btn-ghost">
                Batchmate Login
              </Link>
              <Link to="/register" className="btn-primary py-2.5 text-xs sm:text-sm">
                <Upload className="h-4 w-4" />
                <span>Contribute a Memory</span>
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              {isApproved && (
                <Link to="/dashboard/upload" className="btn-primary py-2.5 text-xs sm:text-sm">
                  <Upload className="h-4 w-4" />
                  <span>Submit Photo</span>
                </Link>
              )}

              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-3.5 py-2 text-xs font-semibold text-royal-900 transition hover:bg-royal-100"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 text-sm font-medium text-navy-900 transition hover:border-royal-200 hover:bg-slate-50"
                >
                  {profile?.profilePicture ? (
                    <img
                      src={profile.profilePicture}
                      alt={profile.fullName}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-royal-100 text-xs font-bold text-royal-900">
                      {(profile?.fullName || 'B').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="max-w-[120px] truncate">
                    {profile?.fullName?.split(' ')[0] || 'Account'}
                  </span>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>

                {userMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setUserMenuOpen(false)}
                    />
                    <div className="absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-editorial">
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {profile?.fullName || 'Batchmate'}
                        </p>
                        <p className="text-xs capitalize text-slate-500">
                          {profile?.accountStatus || 'pending'} • {profile?.role || 'contributor'}
                        </p>
                      </div>
                      <Link
                        to="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-royal-50 hover:text-royal-900"
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        <span>Batchmate Dashboard</span>
                      </Link>
                      <Link
                        to="/dashboard/contributions"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-royal-50 hover:text-royal-900"
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span>My Contributions</span>
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-royal-800 hover:bg-royal-50"
                        >
                          <Shield className="h-4 w-4" />
                          <span>Admin Dashboard</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mobile right controls */}
        <div className="flex items-center gap-1.5 lg:hidden">
          {canShowInstallButton && (
            <button
              type="button"
              onClick={promptInstall}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-3 py-1.5 text-xs font-semibold text-royal-900"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-6 pt-4 lg:hidden">
          <nav className="flex flex-col space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-royal-50 font-semibold text-royal-900'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 border-t border-slate-100 pt-4">
            {!isAuthenticated ? (
              <div className="flex flex-col gap-2.5">
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full justify-center"
                >
                  <Upload className="h-4 w-4" />
                  <span>Contribute a Memory</span>
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full justify-center"
                >
                  Batchmate Login
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {isApproved && (
                  <Link
                    to="/dashboard/upload"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full justify-center"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Submit Photograph</span>
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full justify-center"
                >
                  Batchmate Dashboard
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-royal-50 px-4 py-2.5 text-sm font-semibold text-royal-900"
                  >
                    <Shield className="h-4 w-4" />
                    <span>Admin Dashboard</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 rounded-xl py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
