import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../components/common/Toast';
import Spinner from '../components/common/Spinner';
import AuthProvider from './auth/AuthProvider';
import RequireAuth from './routing/RequireAuth';
import RequireModule from './routing/RequireModule';
import AdminLayout from './layout/AdminLayout';
import AdminHome from './pages/AdminHome';
import LoginPage from './pages/LoginPage';
import { ADMIN_MODULES } from './adminModules';
import { ADMIN_BASE_PATH } from './constants';

const PageLoader = () => (
  <div className="flex justify-center py-16">
    <Spinner size="lg" label="Loading page" />
  </div>
);

/**
 * The admin panel, mounted at /admin/* (main.jsx). Every module has its own
 * URL (e.g. /admin/announcements), so a copied link opens that page directly
 * - after logging in, if needed.
 */
const AdminApp = () => (
  <ToastProvider position="top-right">
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<AdminHome />} />
          {ADMIN_MODULES.map(({ code, path, Page }) => (
            <Route
              key={code}
              path={`${path}/*`}
              element={
                <RequireModule code={code}>
                  <Suspense fallback={<PageLoader />}>
                    <Page />
                  </Suspense>
                </RequireModule>
              }
            />
          ))}
          {/* Unknown /admin/... address -> the first module the user can open. */}
          <Route path="*" element={<Navigate to={ADMIN_BASE_PATH} replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  </ToastProvider>
);

export default AdminApp;
