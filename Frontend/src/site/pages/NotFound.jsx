import { Link } from 'react-router-dom';

/** Shown inside the vendor's layout (in its theme) for an unknown address. */
const NotFound = () => (
  <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-site-border bg-site-surface px-6 py-20 text-center">
    <p className="font-site-heading text-6xl font-bold text-site-primary">404</p>
    <h1 className="font-site-heading text-2xl font-semibold text-site-heading">Page not found</h1>
    <p className="max-w-md text-site-muted">The page you are looking for doesn&apos;t exist or has been moved.</p>
    <Link
      to="/"
      className="mt-2 rounded-lg bg-site-primary px-5 py-2.5 text-sm font-semibold text-site-on-primary transition hover:opacity-90"
    >
      Go to the home page
    </Link>
  </div>
);

export default NotFound;
