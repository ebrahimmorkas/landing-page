import { useSite } from '../SiteContext';
import DesignTree from '../design/DesignTree';
import { MenuLinks, TextPart } from '../design/parts';
import { boxClasses, designOf } from '../design/designUtils';
import Brand from './Brand';

const PART_NAMES = ['brand', 'text', 'links'];

/**
 * Logo + company name (CompanySettings), the vendor's text (Page Content)
 * and the layout's sidebar links (platform owner), laid out by the owner's
 * design (node.design). props.sticky - stays in view while scrolling (md up).
 */
const Sidebar = ({ node, content }) => {
  const { layout } = useSite();
  const design = designOf(node, PART_NAMES);
  const props = node.props || {};

  const parts = {
    brand: (part) => <Brand logoSize={part.logoSize || 'lg'} textSize={part.textSize || 'xl'} />,
    logo: (part) => <Brand logoSize={part.logoSize || 'lg'} showName={false} />,
    name: (part) => <Brand showLogo={false} textSize={part.textSize || 'xl'} />,
    text: (part) => <TextPart value={content?.text} size={part.textSize} fallbackSize="sm" className="leading-relaxed text-site-muted" />,
    links: (part) => (
      <MenuLinks
        links={layout.navigation?.sidebar}
        linkStyle={part.linkStyle}
        direction={part.direction || 'column'}
        align={part.align}
        heading={part.heading}
        label="Sidebar"
      />
    ),
  };

  return (
    <aside
      className={`flex h-full flex-col bg-site-surface text-site-text ${boxClasses(props)} ${
        props.sticky ? 'md:sticky md:top-24 md:h-auto' : ''
      }`}
    >
      <DesignTree node={design} parts={parts} />
    </aside>
  );
};

export default Sidebar;
