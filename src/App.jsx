import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { PwaProvider } from './context/PwaContext';
import MainLayout from './components/layout/MainLayout';
import {
  ProtectedContributorRoute,
  ProtectedAdminRoute,
} from './components/common/RouteGuards';

// Public Pages
import HomePage from './pages/Home/HomePage';
import MemoriesPage from './pages/Memories/MemoriesPage';
import AlbumsPage from './pages/Albums/AlbumsPage';
import AlbumDetailsPage from './pages/AlbumDetails/AlbumDetailsPage';
import YearbookPage from './pages/Yearbook/YearbookPage';
import DirectoryPage from './pages/Directory/DirectoryPage';
import AboutPage from './pages/About/AboutPage';
import PrivacyPage from './pages/Privacy/PrivacyPage';

// Auth Pages
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';

// Contributor Dashboard Pages
import ContributorDashboardPage from './pages/Dashboard/ContributorDashboardPage';
import UploadPhotosPage from './pages/Dashboard/UploadPhotosPage';
import MyContributionsPage from './pages/Dashboard/MyContributionsPage';

// Admin Dashboard Pages
import AdminLayout from './pages/Admin/AdminLayout';
import AdminOverviewPage from './pages/Admin/AdminOverviewPage';
import AdminModerationPage from './pages/Admin/AdminModerationPage';
import AdminPublishedPhotosPage from './pages/Admin/AdminPublishedPhotosPage';
import AdminAlbumsPage from './pages/Admin/AdminAlbumsPage';
import AdminUsersPage from './pages/Admin/AdminUsersPage';
import AdminCorrectionsPage from './pages/Admin/AdminCorrectionsPage';
import AdminSettingsPage from './pages/Admin/AdminSettingsPage';
import AdminLogsPage from './pages/Admin/AdminLogsPage';

export default function App() {
  return (
    <BrowserRouter>
      <PwaProvider>
        <SiteSettingsProvider>
          <AuthProvider>
            <Routes>
            <Route element={<MainLayout />}>
              {/* Public Visitor Routes (No Login Required) */}
              <Route path="/" element={<HomePage />} />
              <Route path="/memories" element={<MemoriesPage />} />
              <Route path="/albums" element={<AlbumsPage />} />
              <Route path="/albums/:albumId" element={<AlbumDetailsPage />} />
              <Route path="/yearbook" element={<YearbookPage />} />
              <Route path="/directory" element={<DirectoryPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />

              {/* Batchmate Authentication */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Protected Batchmate Contributor Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedContributorRoute>
                    <ContributorDashboardPage />
                  </ProtectedContributorRoute>
                }
              />
              <Route
                path="/dashboard/upload"
                element={
                  <ProtectedContributorRoute requireApproved>
                    <UploadPhotosPage />
                  </ProtectedContributorRoute>
                }
              />
              <Route
                path="/dashboard/contributions"
                element={
                  <ProtectedContributorRoute>
                    <MyContributionsPage />
                  </ProtectedContributorRoute>
                }
              />

              {/* Protected Administrator Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedAdminRoute>
                    <AdminLayout />
                  </ProtectedAdminRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="moderation" element={<AdminModerationPage />} />
                <Route path="photos" element={<AdminPublishedPhotosPage />} />
                <Route path="albums" element={<AdminAlbumsPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="corrections" element={<AdminCorrectionsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="logs" element={<AdminLogsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
            </Routes>
          </AuthProvider>
        </SiteSettingsProvider>
      </PwaProvider>
    </BrowserRouter>
  );
}
