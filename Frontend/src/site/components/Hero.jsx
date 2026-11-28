import SiteLink from '../SiteLink';

// node.props.height (set by the platform owner); default md.
const HEIGHTS = Object.freeze({
  sm: 'min-h-[220px]',
  md: 'min-h-[320px]',
  lg: 'min-h-[440px]',
  screen: 'min-h-[80vh]',
});

/**
 * A large heading block: heading, subheading, up to 2 buttons and an
 * optional background image - all entered by the vendor (Page Content).
 * Not shown until the vendor has filled it in.
 */
const Hero = ({ node, content }) => {
  if (!content?.heading) return null;
  const image = content.image;
  const buttons = content.buttons || [];

  return (
    <div
      className={`relative flex h-full w-full overflow-hidden rounded-2xl bg-site-primary text-site-on-primary shadow-sm ${
        HEIGHTS[node.props?.height] || HEIGHTS.md
      }`}
    >
      {image?.url && (
        <>
          <img
            src={image.url}
            alt=""
            width={image.width || undefined}
            height={image.height || undefined}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/45 to-black/10" />
        </>
      )}
      <div className={`relative z-10 flex w-full flex-col justify-center gap-4 p-6 md:p-10 ${image?.url ? 'text-white' : ''}`}>
        <h2 className="max-w-3xl font-site-heading text-3xl font-bold leading-tight md:text-5xl">{content.heading}</h2>
        {content.subheading && (
          <p className="max-w-2xl whitespace-pre-line text-base opacity-90 md:text-lg">{content.subheading}</p>
        )}
        {buttons.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-3">
            {buttons.map((button, index) => (
              <SiteLink
                key={`${button.label}-${button.href}`}
                href={button.href}
                newTab={button.newTab}
                className={
                  index === 0
                    ? 'inline-flex items-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 shadow-sm transition hover:bg-white/90'
                    : 'inline-flex items-center rounded-lg border border-current px-5 py-2.5 text-sm font-semibold transition hover:bg-white/10'
                }
              >
                {button.label}
              </SiteLink>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Hero;
