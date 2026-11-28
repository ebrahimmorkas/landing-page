import { useState } from 'react';
import { useSite } from '../SiteContext';
import SiteLink from '../SiteLink';
import Brand from './Brand';
import { CloseIcon, MenuIcon } from '../icons';

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-site-primary/10 text-site-primary' : 'text-site-text hover:bg-site-primary/5 hover:text-site-primary'
  }`;

/**
 * Logo + company name (CompanySettings) and the layout's navbar links
 * (set by the platform owner). On phones the links fold into a menu.
 * props.sticky - stays at the top while the page scrolls.
 */
const Navbar = ({ node }) => {
  const { layout } = useSite();
  const [isOpen, setIsOpen] = useState(false);
  const links = layout.navigation?.navbar || [];
  const close = () => setIsOpen(false);

  return (
    <header
      className={`w-full border-b border-site-border bg-site-surface/95 backdrop-blur ${
        node.props?.sticky ? 'sticky top-0 z-40' : 'relative'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <Brand />
        {links.length > 0 && (
          <>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {links.map((link) => (
                <SiteLink key={`${link.label}-${link.href}`} href={link.href} newTab={link.newTab} nav className={linkClass}>
                  {link.label}
                </SiteLink>
              ))}
            </nav>
            <button
              type="button"
              className="rounded-lg p-2 text-site-heading hover:bg-site-primary/10 md:hidden"
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isOpen}
              onClick={() => setIsOpen((open) => !open)}
            >
              {isOpen ? <CloseIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
            </button>
          </>
        )}
      </div>
      {isOpen && (
        <nav className="border-t border-site-border bg-site-surface px-4 py-3 md:hidden" aria-label="Main">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <SiteLink
                key={`${link.label}-${link.href}`}
                href={link.href}
                newTab={link.newTab}
                nav
                className={linkClass}
                onClick={close}
              >
                {link.label}
              </SiteLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
};

export default Navbar;
