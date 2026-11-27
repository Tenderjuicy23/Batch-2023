import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import MobileBottomNav from './MobileBottomNav';
import SetupBanner from '../common/SetupBanner';
import OfflineBanner from '../pwa/OfflineBanner';
import InstallAppPrompt from '../pwa/InstallAppPrompt';
import UpdatePrompt from '../pwa/UpdatePrompt';

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-archive-bg text-navy-900">
      <SetupBanner />
      <OfflineBanner />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <div className="pb-20 lg:pb-0">
        <Footer />
      </div>
      <MobileBottomNav />
      <InstallAppPrompt />
      <UpdatePrompt />
    </div>
  );
}
