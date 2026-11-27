import { NavLink } from 'react-router-dom';
import { Home, Images, FolderOpen, Users, BookOpen, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';

export default function MobileBottomNav() {
  const { isAuthenticated } = useAuth();
  const { settings } = useSiteSettings();
  const directoryEnabled = settings?.gallerySettings?.enablePublicDirectory;

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/memories', label: 'Memories', icon: Images },
    { to: '/albums', label: 'Albums', icon: FolderOpen },
    directoryEnabled
      ? { to: '/directory', label: 'Batchmates', icon: Users }
      : { to: '/yearbook', label: 'Yearbook', icon: BookOpen },
    {
      to: isAuthenticated ? '/dashboard' : '/login',
      label: 'Profile',
      icon: User,
    },
  ];

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 pb-safe backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-royal-900 font-semibold' : 'text-slate-500 hover:text-royal-700'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-royal-100 text-royal-900' : 'text-slate-500'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.3 : 1.9} />
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
