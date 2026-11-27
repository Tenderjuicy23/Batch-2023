import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Clock,
  Images,
  FolderOpen,
  Users,
  Settings,
  ClipboardList,
  MessageSquareText,
  Shield,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/moderation', label: 'Photo Moderation', icon: Clock },
  { to: '/admin/photos', label: 'Published Photos', icon: Images },
  { to: '/admin/albums', label: 'Album Management', icon: FolderOpen },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/corrections', label: 'Correction Requests', icon: MessageSquareText },
  { to: '/admin/settings', label: 'Homepage & Settings', icon: Settings },
  { to: '/admin/logs', label: 'Activity Logs', icon: ClipboardList },
];

export default function AdminLayout() {
  const { profile } = useAuth();

  return (
    <div className="container-archive py-8 sm:py-10">
      {/* Admin Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-royal-900 text-white shadow-sm">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-royal-700">
              Batch 2023 Curation &amp; Governance
            </p>
            <h1 className="font-serif text-2xl font-bold text-navy-900 sm:text-3xl">
              Administrator Dashboard
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-slate-500 sm:inline">
            Signed in as <strong className="text-navy-900">{profile?.fullName}</strong>
          </span>
          <Link to="/" className="btn-secondary py-2 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Public Site</span>
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <nav
            className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
            aria-label="Admin sections"
          >
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-royal-900 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-white hover:text-royal-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        {/* Active Admin Section */}
        <div className="min-w-0 lg:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
