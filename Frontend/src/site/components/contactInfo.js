import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon, WhatsAppIcon } from '../icons';

/**
 * The vendor's contact details (CompanySettings) as display rows, in order,
 * leaving out the empty ones: [{ key, label, value, href, Icon }].
 */
export const buildContactItems = (settings) => {
  if (!settings) return [];
  const digits = (value) => value.replace(/[^0-9]/g, '');
  return [
    settings.phone && { key: 'phone', label: 'Phone', value: settings.phone, href: `tel:${settings.phone}`, Icon: PhoneIcon },
    settings.email && { key: 'email', label: 'Email', value: settings.email, href: `mailto:${settings.email}`, Icon: MailIcon },
    settings.whatsapp && {
      key: 'whatsapp',
      label: 'WhatsApp',
      value: settings.whatsapp,
      href: `https://wa.me/${digits(settings.whatsapp)}`,
      external: true,
      Icon: WhatsAppIcon,
    },
    settings.address && { key: 'address', label: 'Address', value: settings.address, Icon: MapPinIcon },
    settings.openingHours && { key: 'openingHours', label: 'Opening hours', value: settings.openingHours, Icon: ClockIcon },
  ].filter(Boolean);
};
