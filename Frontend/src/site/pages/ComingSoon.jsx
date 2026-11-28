import { useEffect } from 'react';

/**
 * Shown while the vendor's website has no active layout yet (the platform
 * owner hasn't applied one). Neutral colours: there is no theme yet.
 */
const ComingSoon = () => {
  useEffect(() => {
    document.title = 'Coming soon';
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-blue-50 px-6">
      <div className="flex max-w-lg flex-col items-center gap-5 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10 text-3xl" aria-hidden="true">
          🚀
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">Coming soon</h1>
        <p className="text-lg text-slate-600">We&apos;re putting the finishing touches on this website. Please check back shortly.</p>
      </div>
    </div>
  );
};

export default ComingSoon;
