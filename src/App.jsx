import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { PwaInstallProvider } from './contexts/PwaInstallContext';
import {
  ADMIN_BASE_PATH,
  ADMIN_LOGIN_PATH,
  ADMIN_RESET_PATH,
} from './lib/constants';
import {
  FullScreenSplash,
  HomeRedirect,
  ProtectedRoute,
} from './components/layout/ProtectedRoute';
import MemberShell from './components/layout/MemberShell';
import PwaStatusBar from './components/ui/PwaStatusBar';
import LoginPage from './features/auth/LoginPage';
import MemberResetPasswordPage from './features/auth/MemberResetPasswordPage';
import AdminLoginPage from './features/auth/AdminLoginPage';
import AdminResetPasswordPage from './features/auth/AdminResetPasswordPage';
import PendingApprovalPage from './features/auth/PendingApprovalPage';
import SuspendedPage from './features/auth/SuspendedPage';
import PrivacyPolicyPage from './features/legal/PrivacyPolicyPage';
import MemberWorkoutTab from './features/member/MemberWorkoutTab';
import MemberDietTab from './features/member/MemberDietTab';
import MemberCustomTab from './features/member/MemberCustomTab';
import MemberProfileCheckinTab from './features/member/MemberProfileCheckinTab';

// Entire Admin Dashboard is strictly code-split via React.lazy()
const AdminDashboard = React.lazy(() =>
  import('./features/admin/AdminDashboard')
);

export default function App() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <ToastProvider>
        <PwaInstallProvider>
          <AuthProvider>
            <PwaStatusBar />
            <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/reset-password" element={<MemberResetPasswordPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/pending" element={<PendingApprovalPage />} />
            <Route path="/suspended" element={<SuspendedPage />} />

            {/* Secret Admin Auth & Recovery Routes (old /admin silently redirects to /login) */}
            <Route path={ADMIN_LOGIN_PATH} element={<AdminLoginPage />} />
            <Route
              path={ADMIN_RESET_PATH}
              element={<AdminResetPasswordPage />}
            />

            {/* Approved Member App (Mobile-First) */}
            <Route
              path="/app"
              element={
                <ProtectedRoute requireApproved>
                  <MemberShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/app/workout" replace />} />
              <Route path="workout" element={<MemberWorkoutTab />} />
              <Route path="diet" element={<MemberDietTab />} />
              <Route path="custom" element={<MemberCustomTab />} />
              <Route path="profile" element={<MemberProfileCheckinTab />} />
            </Route>

            {/* Lazy-Loaded iPad-First Admin Dashboard under non-obvious route */}
            <Route
              path={`${ADMIN_BASE_PATH}/*`}
              element={
                <ProtectedRoute requireAdmin>
                  <Suspense
                    fallback={
                      <FullScreenSplash label="جاري فتح لوحة تحكم G12..." />
                    }
                  >
                    <AdminDashboard />
                  </Suspense>
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </AuthProvider>
        </PwaInstallProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
