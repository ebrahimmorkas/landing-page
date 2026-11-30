import { useState } from 'react';
import { useSite } from '../SiteContext';
import SiteLink from '../SiteLink';
import DesignTree from '../design/DesignTree';
import { MenuLinks } from '../design/parts';
import { boxClasses, designOf } from '../design/designUtils';
import { CloseIcon, MenuIcon } from '../icons';
import Brand from './Brand';

const PART_NAMES = ['brand', 'links'];
const PADDINGS_Y = Object.freeze({ none: 'py-0', sm: 'py-3', md: 'py-4', lg: 'py-6' });

const mobileLinkClass = ({ isActive }) =>
  `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-site-primary/10 text-site-primary' : 'text-site-text hover:bg-site-primary/5 hover:text-site-primary'
  }`;

/**
 * Logo / company name (CompanySettings) and the layout's navbar links
 * (platform owner), laid out by the owner's design (node.design). On phones
 * the links part becomes a menu button and the links open below the bar.
 * props: sticky (stays at the top), contained (centred maximum width),
 * padding (height), border (line below), shadow, rounded.
 */
const Navbar = ({ node }) => {
  const { layout } = useSite();
  const [isOpen, setIsOpen] = useState(false);
  const links = layout.navigation?.navbar || [];
  const design = designOf(node, PART_NAMES);
  const props = node.props || {};
  const close = () => setIsOpen(false);

  const parts = {
    brand: (part) => <Brand logoSize={part.logoSize} textSize={part.textSize} />,
    logo: (part) => <Brand logoSize={part.logoSize} showName={false} />,
    name: (part) => <Brand showLogo={false} textSize={part.textSize} />,
    links: (part) =>
      links.length > 0 ? (
        <>
          <div className="hidden md:block">
            <MenuLinks links={links} linkStyle={part.linkStyle} direction={part.direction} align={part.align} heading={part.heading} label="Main" />
          </div>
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
      ) : null,
  };

  return (
    <header
      className={`w-full bg-site-surface/95 text-site-text backdrop-blur ${props.border ? 'border-b border-site-border' : ''} ${boxClasses(
        props,
        { withBorder: false, withPadding: false },
      )} ${props.sticky ? 'sticky top-0 z-40' : 'relative'}`}
    >
      <div className={`px-4 md:px-6 ${PADDINGS_Y[props.padding] || PADDINGS_Y.sm} ${props.contained ? 'mx-auto max-w-7xl' : ''}`}>
        <DesignTree node={design} parts={parts} />
      </div>
      {isOpen && links.length > 0 && (
        <nav className="border-t border-site-border bg-site-surface px-4 py-3 md:hidden" aria-label="Main">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <SiteLink key={`${link.label}-${link.href}`} href={link.href} newTab={link.newTab} nav className={mobileLinkClass} onClick={close}>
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
