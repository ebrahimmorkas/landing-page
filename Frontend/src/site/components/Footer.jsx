import { useSite } from '../SiteContext';
import DesignTree from '../design/DesignTree';
import { ContactListPart, MenuLinks, SocialPart, TextPart } from '../design/parts';
import { boxClasses, designOf } from '../design/designUtils';
import Brand from './Brand';
import { buildContactItems } from './contactInfo';

const PART_NAMES = ['brand', 'social', 'contact', 'links', 'copyright'];
const PADDINGS_Y = Object.freeze({ none: 'py-0', sm: 'py-4', md: 'py-6', lg: 'py-10' });

// Read once: the copyright year doesn't change while the page is open.
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Company name / logo, contact details, social links and copyright
 * (CompanySettings, entered by the vendor) and the layout's footer links
 * (platform owner), laid out by the owner's design (node.design).
 * props: contained (centred maximum width), padding, border (line above),
 * shadow, rounded.
 */
const Footer = ({ node }) => {
  const { layout, companySettings } = useSite();
  const design = designOf(node, PART_NAMES);
  const props = node.props || {};
  const copyright = companySettings?.copyrightText || `© ${CURRENT_YEAR} ${companySettings?.companyName || ''}`.trim();

  const parts = {
    brand: (part) => <Brand logoSize={part.logoSize} textSize={part.textSize} />,
    logo: (part) => <Brand logoSize={part.logoSize} showName={false} />,
    name: (part) => <Brand showLogo={false} textSize={part.textSize} />,
    social: (part) => <SocialPart socialLinks={companySettings?.socialLinks} direction={part.direction} align={part.align} heading={part.heading} />,
    contact: (part) => (
      <ContactListPart items={buildContactItems(companySettings)} direction={part.direction} align={part.align} heading={part.heading} />
    ),
    links: (part) => (
      <MenuLinks
        links={layout.navigation?.footer}
        linkStyle={part.linkStyle || 'plain'}
        direction={part.direction || 'column'}
        align={part.align}
        heading={part.heading}
        label="Footer"
      />
    ),
    copyright: (part) => <TextPart value={copyright} size={part.textSize} fallbackSize="xs" className="text-site-muted" />,
  };

  return (
    <footer
      className={`w-full bg-site-surface text-site-text ${props.border ? 'border-t border-site-border' : ''} ${boxClasses(props, {
        withBorder: false,
        withPadding: false,
      })}`}
    >
      <div className={`px-4 md:px-6 ${PADDINGS_Y[props.padding] || PADDINGS_Y.lg} ${props.contained ? 'mx-auto max-w-7xl' : ''}`}>
        <DesignTree node={design} parts={parts} />
      </div>
    </footer>
  );
};

export default Footer;
