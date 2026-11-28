import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AccessDeniedPage, FullPageErrorScreen, ServerErrorPage } from './components/errors'
import Spinner from './components/common/Spinner'

const ComponentShowcase = lazy(() => import('./components/common/ComponentShowcase'))
// The admin panel only downloads when an /admin/... page is opened, so the
// public website never loads its code.
const AdminApp = lazy(() => import('./admin/AdminApp'))

// Development only: open /?preview=error or /?preview=access-denied to see
// the pages without having to make the backend fail, or /?preview=components
// for the reusable component gallery.
const DEV_PREVIEWS = {
  components: () => <Suspense fallback={null}><ComponentShowcase /></Suspense>,
  error: () => <ServerErrorPage reference="00000000-0000-4000-8000-000000000000" details="Example error message from a development backend" />,
  'access-denied': () => <AccessDeniedPage reference="00000000-0000-4000-8000-000000000000" message="This feature is not included in your plan." />,
}
const preview = import.meta.env.DEV ? DEV_PREVIEWS[new URLSearchParams(window.location.search).get('preview')] : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {preview ? preview() : (
      <FullPageErrorScreen>
        <BrowserRouter>
          <Routes>
            <Route
              path="/admin/*"
              element={
                <Suspense fallback={<Spinner fullScreen label="Loading" />}>
                  <AdminApp />
                </Suspense>
              }
            />
            {/* The vendor's public website (not built yet). */}
            <Route path="*" element={<App />} />
          </Routes>
        </BrowserRouter>
      </FullPageErrorScreen>
    )}
  </StrictMode>,
)
