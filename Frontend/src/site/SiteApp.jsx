import { useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { api } from '../utils/apiClient';
import Spinner from '../components/common/Spinner';
import { SiteContext } from './SiteContext';
import { buildThemeStyle, loadThemeFonts } from './theme';
import SitePage from './SitePage';
import ComingSoon from './pages/ComingSoon';

/**
 * The vendor's public website. Loads everything it needs in ONE request
 * (GET /api/site/public: layout, company details, section content) and
 * draws the layout the platform owner set with `npm run apply-layout`.
 * No layout yet -> "Coming soon". Banners / announcements are fetched by
 * their components, only when the layout has them.
 */
const SiteApp = () => {
  const [state, setState] = useState({ status: 'loading', site: null });

  useEffect(() => {
    let isCurrent = true;
    api.get('/site/public').then(
      (site) => isCurrent && setState({ status: 'ready', site }),
      // 500 / 403 open their full-page screen (apiClient); this covers the rest.
      () => isCurrent && setState({ status: 'error', site: null }),
    );
    return () => {
      isCurrent = false;
    };
  }, []);

  const site = state.site;
  const layout = site?.layout || null;
  const themeStyle = useMemo(() => (layout ? buildThemeStyle(layout.theme) : null), [layout]);

  useEffect(() => {
    if (layout) loadThemeFonts(layout.theme?.fonts);
  }, [layout]);

  if (state.status === 'loading') return <Spinner fullScreen label="Loading" />;

  if (state.status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg text-slate-700">This website could not be loaded.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!layout) return <ComingSoon />;

  return (
    <SiteContext.Provider value={site}>
      {/* overflow-x-clip: sliding animations never add a sideways scrollbar (and, unlike hidden, keeps sticky working). */}
      <div style={themeStyle} className="min-h-screen overflow-x-clip bg-site-background font-site-body text-site-text antialiased">
        <Routes>
          {layout.pages.map((page) => (
            <Route key={page.key} path={page.path} element={<SitePage page={page} />} />
          ))}
          <Route path="*" element={<SitePage page={null} />} />
        </Routes>
      </div>
    </SiteContext.Provider>
  );
};

export default SiteApp;
