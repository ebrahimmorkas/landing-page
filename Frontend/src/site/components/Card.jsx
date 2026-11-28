import SiteLink from '../SiteLink';
import { ArrowRightIcon } from '../icons';

/**
 * An image, title, description and an optional button - all entered by the
 * vendor (Page Content). Not shown until the vendor has filled it in.
 */
const Card = ({ content }) => {
  if (!content?.title) return null;
  const { image, button } = content;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-site-border bg-site-surface shadow-sm transition-shadow hover:shadow-md">
      {image?.url && (
        <img
          src={image.url}
          alt=""
          width={image.width || undefined}
          height={image.height || undefined}
          loading="lazy"
          className="aspect-[16/10] w-full object-cover"
        />
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="font-site-heading text-lg font-semibold text-site-heading">{content.title}</h3>
        {content.description && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-site-muted">{content.description}</p>
        )}
        {button?.href && (
          <SiteLink
            href={button.href}
            newTab={button.newTab}
            className="mt-auto inline-flex items-center gap-1.5 self-start pt-3 text-sm font-semibold text-site-primary hover:underline"
          >
            {button.label}
            <ArrowRightIcon className="h-4 w-4" />
          </SiteLink>
        )}
      </div>
    </article>
  );
};

export default Card;
