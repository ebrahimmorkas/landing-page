import DesignTree from '../design/DesignTree';
import { ButtonsPart, ImagePart, TextPart } from '../design/parts';
import { boxClasses, collectParts, designOf, showsAnything } from '../design/designUtils';
import { PADDINGS } from '../layoutStyles';

const PART_NAMES = ['heading', 'subheading', 'buttons'];

// node.props.height (set by the platform owner).
const HEIGHTS = Object.freeze({
  sm: 'min-h-[220px]',
  md: 'min-h-[320px]',
  lg: 'min-h-[440px]',
  screen: 'min-h-[80vh]',
});

/**
 * A large block on the theme colour: heading, subheading, buttons and an
 * image - entered by the vendor (Page Content), laid out by the platform
 * owner's design (node.design). The image is the background unless the
 * design places an "image" part. Not shown until something is filled in.
 */
const Hero = ({ node, content }) => {
  const design = designOf(node, PART_NAMES);
  const placesImage = collectParts(design).has('image');
  const background = !placesImage && content?.image?.url ? content.image : null;
  const hasValue = {
    heading: !!content?.heading,
    subheading: !!content?.subheading,
    image: !!content?.image?.url,
    buttons: (content?.buttons || []).length > 0,
  };
  if (!content || (!background && !showsAnything(design, hasValue))) return null;
  const props = node.props || {};

  const parts = {
    heading: (part) => (
      <TextPart as="h2" value={content.heading} size={part.textSize} fallbackSize="4xl" className="font-site-heading font-bold leading-tight" />
    ),
    subheading: (part) => <TextPart value={content.subheading} size={part.textSize} fallbackSize="lg" className="opacity-90" />,
    image: (part) => <ImagePart image={content.image} ratio={part.ratio} fit={part.fit} rounded={part.rounded} />,
    buttons: (part) => (
      <ButtonsPart buttons={content.buttons} buttonStyle={part.buttonStyle} direction={part.direction} align={part.align} inverted />
    ),
  };

  return (
    <div
      className={`relative flex h-full w-full overflow-hidden bg-site-primary text-site-on-primary ${HEIGHTS[props.height] || HEIGHTS.md} ${boxClasses(props, { withPadding: false })}`}
    >
      {background && (
        <>
          <img
            src={background.url}
            alt=""
            width={background.width || undefined}
            height={background.height || undefined}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/45 to-black/10" />
        </>
      )}
      <div className={`relative z-10 flex w-full ${PADDINGS[props.padding] || ''} ${background ? 'text-white' : ''}`}>
        <DesignTree node={design} parts={parts} className="flex-1" />
      </div>
    </div>
  );
};

export default Hero;
