import { useSite } from '../SiteContext';
import SiteLink from '../SiteLink';
import Brand from './Brand';

const linkClass = ({ isActive }) =>
  `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-site-primary text-site-on-primary' : 'text-site-text hover:bg-site-primary/10 hover:text-site-primary'
  }`;

/**
 * Logo + company name (CompanySettings), the vendor's text (Page Content)
 * and the layout's sidebar links (set by the platform owner).
 */
const Sidebar = ({ content }) => {
  const { layout } = useSite();
  const links = layout.navigation?.sidebar || [];

  return (
    <aside className="flex h-full flex-col gap-5 rounded-2xl border border-site-border bg-site-surface p-5 shadow-sm md:sticky md:top-24 md:h-auto">
      <Brand size="lg" />
      {content?.text && <p className="whitespace-pre-line text-sm leading-relaxed text-site-muted">{content.text}</p>}
      {links.length > 0 && (
        <nav aria-label="Sidebar" className="flex flex-col gap-1 border-t border-site-border pt-4">
          {links.map((link) => (
            <SiteLink key={`${link.label}-${link.href}`} href={link.href} newTab={link.newTab} nav className={linkClass}>
              {link.label}
            </SiteLink>
          ))}
        </nav>
      )}
    </aside>
  );
};

export default Sidebar;
