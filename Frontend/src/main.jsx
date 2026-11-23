import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AccessDeniedPage, FullPageErrorScreen, ServerErrorPage } from './components/errors'

// Development only: open /?preview=error or /?preview=access-denied to see
// the pages without having to make the backend fail.
const DEV_PREVIEWS = {
  error: () => <ServerErrorPage reference="00000000-0000-4000-8000-000000000000" details="Example error message from a development backend" />,
  'access-denied': () => <AccessDeniedPage reference="00000000-0000-4000-8000-000000000000" message="This feature is not included in your plan." />,
}
const preview = import.meta.env.DEV ? DEV_PREVIEWS[new URLSearchParams(window.location.search).get('preview')] : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {preview ? preview() : (
      <FullPageErrorScreen>
        <App />
      </FullPageErrorScreen>
    )}
  </StrictMode>,
)
