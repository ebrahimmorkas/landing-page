import SiteLink from '../SiteLink';
import { ArrowRightIcon } from '../icons';
import { SOCIAL_ICONS } from '../socialIcons';
import { cx } from '../layoutStyles';
import { textSizeClass } from './designUtils';

// The building blocks components use for their parts. Each takes the part's
// options from the design (textSize, ratio, buttonStyle, direction...).


const IMAGE_RATIOS = Object.freeze({
  auto: '',
  square: 'aspect-square',
  landscape: 'aspect-[4/3]',
  wide: 'aspect-video',
  portrait: 'aspect-[3/4]',
});

// part.align -> how a group of buttons / links lines up.
const JUSTIFY_BY_ALIGN = Object.freeze({ left: 'justify-start', center: 'justify-center', right: 'justify-end' });
const ITEMS_BY_ALIGN = Object.freeze({ left: 'items-start', center: 'items-center', right: 'items-end' });

const groupClasses = (direction, align, gap = 'gap-3') =>
  direction === 'column'
    ? cx('flex flex-col', gap, ITEMS_BY_ALIGN[align] || 'items-start')
    : cx('flex flex-wrap items-center', gap, JUSTIFY_BY_ALIGN[align]);

/** A small title above a group (part.heading). */
export const PartHeading = ({ children }) =>
  children ? (
    <h2 className="mb-3 font-site-heading text-sm font-semibold uppercase tracking-wide text-site-heading">{children}</h2>
  ) : null;

/** Plain text kept on its lines. */
export const TextPart = ({ as: Tag = 'p', value, size, fallbackSize = 'md', className = '' }) =>
  value ? <Tag className={cx('whitespace-pre-line break-words', textSizeClass(size, fallbackSize), className)}>{value}</Tag> : null;

/**
 * An image ({ url, width, height }) with the part's ratio / fit / rounded
 * options, in a frame that clips it (the zoomImage hover stays inside).
 */
export const ImagePart = ({ image, ratio, fit, rounded, className = '' }) =>
  image?.url ? (
    <div className={cx('overflow-hidden', rounded && 'rounded-xl', className)}>
      <img
        src={image.url}
        alt=""
        width={image.width || undefined}
        height={image.height || undefined}
        loading="lazy"
        className={cx('block w-full', IMAGE_RATIOS[ratio] || '', fit === 'contain' ? 'object-contain' : 'object-cover')}
      />
    </div>
  ) : null;

const BUTTON_BASE = 'inline-flex items-center gap-1.5 text-sm font-semibold transition';
const BUTTON_STYLES = Object.freeze({
  solid: 'rounded-lg bg-site-primary px-5 py-2.5 text-site-on-primary shadow-sm hover:opacity-90',
  outline: 'rounded-lg border border-current px-5 py-2.5 hover:bg-site-primary/10',
  soft: 'rounded-lg bg-site-primary/10 px-5 py-2.5 text-site-primary hover:bg-site-primary/20',
  text: 'text-site-primary hover:underline',
});
// On a coloured background (Hero) "solid" is white and the others follow the text colour.
const INVERTED_STYLES = Object.freeze({
  solid: 'rounded-lg bg-white px-5 py-2.5 text-gray-900 shadow-sm hover:bg-white/90',
  outline: 'rounded-lg border border-current px-5 py-2.5 hover:bg-white/10',
  soft: 'rounded-lg bg-white/15 px-5 py-2.5 hover:bg-white/25',
  text: 'hover:underline',
});

/**
 * The vendor's buttons ([{ label, href, newTab }]). With "solid", buttons
 * after the first are drawn as "outline" so the main one stands out.
 */
export const ButtonsPart = ({ buttons, buttonStyle = 'solid', direction, align, inverted = false }) => {
  const list = (buttons || []).filter((button) => button?.href && button?.label);
  if (list.length === 0) return null;
  const styles = inverted ? INVERTED_STYLES : BUTTON_STYLES;
  return (
    <div className={groupClasses(direction, align)}>
      {list.map((button, index) => {
        const style = buttonStyle === 'solid' && index > 0 ? 'outline' : buttonStyle;
        return (
          <SiteLink
            key={`${button.label}-${button.href}`}
            href={button.href}
            newTab={button.newTab}
            className={cx(BUTTON_BASE, styles[style] || styles.solid)}
          >
            {button.label}
            {style === 'text' && <ArrowRightIcon className="h-4 w-4" />}
          </SiteLink>
        );
      })}
    </div>
  );
};

const LINK_STYLES = Object.freeze({
  plain: ({ isActive }) =>
    cx('text-sm transition-colors', isActive ? 'font-semibold text-site-primary' : 'text-site-text hover:text-site-primary'),
  pill: ({ isActive }) =>
    cx(
      'block rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-site-primary/10 text-site-primary' : 'text-site-text hover:bg-site-primary/5 hover:text-site-primary',
    ),
  underline: ({ isActive }) =>
    cx(
      'border-b-2 py-1 text-sm font-medium transition-colors',
      isActive ? 'border-site-primary text-site-primary' : 'border-transparent text-site-text hover:text-site-primary',
    ),
});

/** A menu of the layout (navigation.navbar / sidebar / footer). */
export const MenuLinks = ({ links, linkStyle = 'pill', direction = 'row', align, heading, label, onNavigate }) => {
  if (!links?.length) return null;
  return (
    <div>
      <PartHeading>{heading}</PartHeading>
      <nav aria-label={label} className={groupClasses(direction, align, direction === 'column' ? 'gap-1' : 'gap-1 md:gap-2')}>
        {links.map((link) => (
          <SiteLink
            key={`${link.label}-${link.href}`}
            href={link.href}
            newTab={link.newTab}
            nav
            className={LINK_STYLES[linkStyle] || LINK_STYLES.pill}
            onClick={onNavigate}
          >
            {link.label}
          </SiteLink>
        ))}
      </nav>
    </div>
  );
};

/** CompanySettings.socialLinks as icons. */
export const SocialPart = ({ socialLinks, direction = 'row', align, heading }) => {
  const socials = Object.entries(socialLinks || {}).filter(([network, url]) => url && SOCIAL_ICONS[network]);
  if (socials.length === 0) return null;
  return (
    <div>
      <PartHeading>{heading}</PartHeading>
      <div className={groupClasses(direction, align, 'gap-2')}>
        {socials.map(([network, url]) => {
          const { Icon, label } = SOCIAL_ICONS[network];
          return (
            <a
              key={network}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className="inline-flex rounded-full border border-site-border p-2 text-site-muted transition-colors hover:border-site-primary hover:text-site-primary"
            >
              <Icon className="h-4 w-4" />
            </a>
          );
        })}
      </div>
    </div>
  );
};

const ContactValue = ({ item, className }) =>
  item.href ? (
    <a
      href={item.href}
      className={cx('break-words hover:text-site-primary', className)}
      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {item.value}
    </a>
  ) : (
    <span className={cx('whitespace-pre-line break-words', className)}>{item.value}</span>
  );

/** Every contact detail as one list (buildContactItems rows). */
export const ContactListPart = ({ items, direction = 'column', align, heading }) => {
  if (!items?.length) return null;
  return (
    <div>
      <PartHeading>{heading}</PartHeading>
      <ul className={cx(groupClasses(direction, align, direction === 'column' ? 'gap-2.5' : 'gap-x-6 gap-y-2.5'), 'text-sm')}>
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-2.5">
            <item.Icon className="mt-0.5 h-4 w-4 shrink-0 text-site-primary" />
            <ContactValue item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
};

/** One contact detail: a card (icon, label, value) or a plain line. */
export const ContactItemPart = ({ item, itemStyle = 'card', showLabel = true }) => {
  if (!item) return null;
  const body = (
    <>
      <span
        className={cx(
          'flex shrink-0 items-center justify-center text-site-primary',
          itemStyle === 'card' ? 'h-11 w-11 rounded-full bg-site-primary/10' : 'mt-0.5',
        )}
      >
        <item.Icon className={itemStyle === 'card' ? 'h-5 w-5' : 'h-4 w-4'} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 text-left">
        {showLabel && <span className="text-xs font-semibold uppercase tracking-wide text-site-muted">{item.label}</span>}
        <span className="whitespace-pre-line break-words font-medium text-site-heading">{item.value}</span>
      </span>
    </>
  );
  const className = cx(
    'flex h-full items-start gap-4',
    itemStyle === 'card' && 'rounded-2xl border border-site-border bg-site-surface p-5 shadow-sm',
  );
  return item.href ? (
    <a
      href={item.href}
      className={cx(className, 'transition-colors hover:border-site-primary')}
      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  );
};
