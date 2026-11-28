import { useSite } from '../SiteContext';
import SiteLink from '../SiteLink';
import Brand from './Brand';
import { buildContactItems } from './contactInfo';
import { SOCIAL_ICONS } from '../socialIcons';

// Read once: the copyright year doesn't change while the page is open.
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Company name / logo, contact details and social links (CompanySettings,
 * entered by the vendor) and the layout's footer links (platform owner).
 */
const Footer = () => {
  const { layout, companySettings } = useSite();
  const links = layout.navigation?.footer || [];
  const contacts = buildContactItems(companySettings);
  const socials = Object.entries(companySettings?.socialLinks || {}).filter(([network, url]) => url && SOCIAL_ICONS[network]);
  const copyright = companySettings?.copyrightText
    || `© ${CURRENT_YEAR} ${companySettings?.companyName || ''}`.trim();

  return (
    <footer className="w-full border-t border-site-border bg-site-surface text-site-text">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3 md:px-6">
        <div className="flex flex-col gap-4">
          <Brand />
          {socials.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {socials.map(([network, url]) => {
                const { Icon, label } = SOCIAL_ICONS[network];
                return (
                  <a
                    key={network}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="rounded-full border border-site-border p-2 text-site-muted transition-colors hover:border-site-primary hover:text-site-primary"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {contacts.length > 0 && (
          <div>
            <h2 className="mb-3 font-site-heading text-sm font-semibold uppercase tracking-wide text-site-heading">Contact</h2>
            <ul className="flex flex-col gap-2.5 text-sm">
              {contacts.map(({ key, value, href, external, Icon }) => (
                <li key={key} className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-site-primary" />
                  {href ? (
                    <a
                      href={href}
                      className="break-words hover:text-site-primary"
                      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    >
                      {value}
                    </a>
                  ) : (
                    <span className="whitespace-pre-line break-words">{value}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {links.length > 0 && (
          <div>
            <h2 className="mb-3 font-site-heading text-sm font-semibold uppercase tracking-wide text-site-heading">Links</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {links.map((link) => (
                <li key={`${link.label}-${link.href}`}>
                  <SiteLink href={link.href} newTab={link.newTab} className="hover:text-site-primary">
                    {link.label}
                  </SiteLink>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {copyright && (
        <div className="border-t border-site-border">
          <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-site-muted md:px-6">{copyright}</p>
        </div>
      )}
    </footer>
  );
};

export default Footer;
