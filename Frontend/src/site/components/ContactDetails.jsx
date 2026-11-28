import { useSite } from '../SiteContext';
import { buildContactItems } from './contactInfo';

/** The vendor's contact details (CompanySettings) as cards - for a contact page. */
const ContactDetails = () => {
  const { companySettings } = useSite();
  const items = buildContactItems(companySettings);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-site-border bg-site-surface p-8 text-center text-site-muted">
        Contact details will be available soon.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(({ key, label, value, href, external, Icon }) => {
        const body = (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-site-primary/10 text-site-primary">
              <Icon className="h-5 w-5" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-site-muted">{label}</span>
              <span className="whitespace-pre-line break-words font-medium text-site-heading">{value}</span>
            </span>
          </>
        );
        const className = 'flex items-start gap-4 rounded-2xl border border-site-border bg-site-surface p-5 shadow-sm';
        return href ? (
          <a
            key={key}
            href={href}
            className={`${className} transition-colors hover:border-site-primary`}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {body}
          </a>
        ) : (
          <div key={key} className={className}>
            {body}
          </div>
        );
      })}
    </div>
  );
};

export default ContactDetails;
