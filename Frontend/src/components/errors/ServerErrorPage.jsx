import ErrorPage from './ErrorPage';
import { ServerErrorIcon } from './icons';

/**
 * The Error page - shown when the backend reports an unexpected error (a 500
 * from logException(), saved as an ErrorLog whose requestId is `reference`).
 * `details` (the real error message) only arrives from a development backend.
 */
const ServerErrorPage = ({ reference, details, onDismiss, homePath = '/' }) => (
  <ErrorPage
    tone="danger"
    icon={<ServerErrorIcon />}
    code="Error 500"
    title="Something went wrong on our end"
    titleId="server-error-title"
    description="We've recorded this error and will look into it. Please try again in a moment."
    reference={reference}
    referenceLabel="Error reference"
    details={details}
    primaryAction={{ label: 'Try again', onClick: () => window.location.reload() }}
    secondaryAction={{ label: 'Go to home', onClick: () => { window.location.href = homePath; } }}
    onDismiss={onDismiss}
  />
);

export default ServerErrorPage;
