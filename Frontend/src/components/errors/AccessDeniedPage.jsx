import ErrorPage from './ErrorPage';
import { AccessDeniedIcon } from './icons';

const goBack = () => {
  if (window.history.length > 1) window.history.back();
  else window.location.href = '/';
};

/**
 * The Access Denied page - shown when the backend refuses a request (a 403
 * from logAccessDenied(), saved as an AccessDenied record whose requestId is
 * `reference`). `message` is the backend's user-facing reason.
 */
const AccessDeniedPage = ({ reference, message, onDismiss, homePath = '/' }) => (
  <ErrorPage
    tone="warning"
    icon={<AccessDeniedIcon />}
    code="Error 403"
    title="Access denied"
    titleId="access-denied-title"
    description={message || "You don't have permission to view this page or perform this action."}
    reference={reference}
    referenceLabel="Access reference"
    primaryAction={{ label: 'Go to home', onClick: () => { window.location.href = homePath; } }}
    secondaryAction={{ label: 'Go back', onClick: goBack }}
    onDismiss={onDismiss}
  />
);

export default AccessDeniedPage;
