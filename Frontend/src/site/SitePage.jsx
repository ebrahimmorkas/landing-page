import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useSite } from './SiteContext';
import LayoutNode from './LayoutNode';

const setMetaDescription = (text) => {
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.appendChild(meta);
  }
  meta.content = text || '';
};

/**
 * One page of the vendor's website: the shell (Navbar, Footer...) with the
 * page's own tree where the shell's outlet is. page = null -> "not found"
 * inside the shell.
 */
const SitePage = ({ page }) => {
  const { layout, companySettings } = useSite();
  const location = useLocation();
  const hidden = useMemo(() => new Set(page?.hideShell || []), [page]);

  useEffect(() => {
    const companyName = companySettings?.companyName;
    const title = page ? page.title : 'Page not found';
    document.title = companyName && title !== companyName ? `${title} | ${companyName}` : title;
    setMetaDescription(page?.description);
  }, [page, companySettings]);

  // '/about#team' scrolls to the section; a new page starts at the top.
  useEffect(() => {
    const id = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
    const target = id ? document.getElementById(id) : null;
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  return <LayoutNode node={layout.shell} page={page} hidden={hidden} />;
};

export default SitePage;
