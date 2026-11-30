import { useSite } from '../SiteContext';
import DesignTree from '../design/DesignTree';
import { ContactItemPart, SocialPart } from '../design/parts';
import { boxClasses, designOf } from '../design/designUtils';
import { buildContactItems } from './contactInfo';

const PART_NAMES = ['phone', 'email', 'whatsapp', 'address', 'openingHours'];

/**
 * The vendor's contact details (CompanySettings) - for a contact page -
 * laid out by the platform owner's design (node.design): each detail is a
 * part (phone, email, whatsapp, address, openingHours), plus social icons.
 */
const ContactDetails = ({ node }) => {
  const { companySettings } = useSite();
  const design = designOf(node, PART_NAMES);
  const items = Object.fromEntries(buildContactItems(companySettings).map((item) => [item.key, item]));
  const hasSocial = Object.values(companySettings?.socialLinks || {}).some(Boolean);

  if (Object.keys(items).length === 0 && !hasSocial) {
    return (
      <div className="rounded-2xl border border-site-border bg-site-surface p-8 text-center text-site-muted">
        Contact details will be available soon.
      </div>
    );
  }

  const item = (key) => (part) => <ContactItemPart item={items[key]} itemStyle={part.itemStyle} showLabel={part.showLabel !== false} />;
  const parts = {
    phone: item('phone'),
    email: item('email'),
    whatsapp: item('whatsapp'),
    address: item('address'),
    openingHours: item('openingHours'),
    social: (part) => <SocialPart socialLinks={companySettings?.socialLinks} direction={part.direction} align={part.align} heading={part.heading} />,
  };

  return (
    <div className={`text-site-text ${boxClasses(node.props)}`}>
      <DesignTree node={design} parts={parts} />
    </div>
  );
};

export default ContactDetails;
