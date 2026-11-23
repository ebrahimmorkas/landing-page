import { useEffect, useState } from 'react';
import { onAccessDenied, onServerError } from '../../utils/apiClient';
import AccessDeniedPage from './AccessDeniedPage';
import ServerErrorPage from './ServerErrorPage';

/**
 * Mounted once around the whole app (main.jsx). When any API call comes back
 * as a 500 or 403 with a reference, the matching page covers the screen. The
 * app underneath stays mounted, so "Dismiss" returns to it as it was.
 */
const FullPageErrorScreen = ({ children, homePath = '/' }) => {
  const [screen, setScreen] = useState(null); // { type: 'error' | 'accessDenied', ...props }

  useEffect(() => {
    onServerError((error) => setScreen({ type: 'error', ...error }));
    onAccessDenied((denial) => setScreen({ type: 'accessDenied', ...denial }));
    return () => {
      onServerError(null);
      onAccessDenied(null);
    };
  }, []);

  const dismiss = () => setScreen(null);
  const labelledBy = screen?.type === 'accessDenied' ? 'access-denied-title' : 'server-error-title';

  return (
    <>
      {children}
      {screen && (
        <div className="fixed inset-0 z-[1000] overflow-y-auto" role="alertdialog" aria-modal="true" aria-labelledby={labelledBy}>
          {screen.type === 'accessDenied' ? (
            <AccessDeniedPage reference={screen.reference} message={screen.message} onDismiss={dismiss} homePath={homePath} />
          ) : (
            <ServerErrorPage reference={screen.reference} details={screen.details} onDismiss={dismiss} homePath={homePath} />
          )}
        </div>
      )}
    </>
  );
};

export default FullPageErrorScreen;
