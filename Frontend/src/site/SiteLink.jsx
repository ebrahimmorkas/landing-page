import { Link, NavLink, useLocation } from 'react-router-dom';
import { EXTERNAL_LINK_PATTERN } from './siteConstants';

/**
 * A link of the vendor's website (layout menus, Hero / Card buttons):
 *   '/about', '/about#team' - another page (and section), without reloading
 *   '#team'                 - a section of the current page
 *   https:// mailto: tel:   - a normal link (new tab when newTab)
 *
 * @param {Object} props
 * @param {string} props.href
 * @param {boolean} props.newTab - Open in a new tab (any link)
 * @param {boolean} props.nav - Mark the link of the current page (menus)
 * @param {string|Function} props.className - For nav links: ({ isActive }) => string
 */
const SiteLink = ({ href, newTab = false, nav = false, className, children, onClick }) => {
  const location = useLocation();
  const staticClass = typeof className === 'function' ? className({ isActive: false }) : className;

  if (EXTERNAL_LINK_PATTERN.test(href)) {
    return (
      <a
        href={href}
        className={staticClass}
        onClick={onClick}
        {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  }

  const to = href.startsWith('#') ? `${location.pathname}${href}` : href;
  if (newTab) {
    return (
      <a href={to} className={staticClass} onClick={onClick} target="_blank" rel="noopener">
        {children}
      </a>
    );
  }
  // Only plain page links are marked as active (not section links).
  if (nav && !to.includes('#')) {
    return (
      <NavLink to={to} end className={className} onClick={onClick}>
        {children}
      </NavLink>
    );
  }
  return (
    <Link to={to} className={staticClass} onClick={onClick}>
      {children}
    </Link>
  );
};

export default SiteLink;
