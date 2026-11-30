import DesignTree from '../design/DesignTree';
import { ButtonsPart, ImagePart, TextPart } from '../design/parts';
import { boxClasses, designOf, showsAnything } from '../design/designUtils';

const PART_NAMES = ['image', 'title', 'description', 'button'];

/**
 * An image, title, description and a button - entered by the vendor (Page
 * Content), laid out by the platform owner's design (node.design). Not shown
 * until something the design shows has been filled in.
 */
const Card = ({ node, content }) => {
  const design = designOf(node, PART_NAMES);
  const hasValue = {
    image: !!content?.image?.url,
    title: !!content?.title,
    description: !!content?.description,
    button: !!content?.button?.href,
  };
  if (!content || !showsAnything(design, hasValue)) return null;

  const parts = {
    image: (part) => <ImagePart image={content.image} ratio={part.ratio} fit={part.fit} rounded={part.rounded} />,
    title: (part) => (
      <TextPart as="h3" value={content.title} size={part.textSize} fallbackSize="lg" className="font-site-heading font-semibold text-site-heading" />
    ),
    description: (part) => (
      <TextPart value={content.description} size={part.textSize} fallbackSize="sm" className="leading-relaxed text-site-muted" />
    ),
    button: (part) =>
      hasValue.button ? (
        <ButtonsPart buttons={[content.button]} buttonStyle={part.buttonStyle || 'text'} direction={part.direction} align={part.align} />
      ) : null,
  };

  return (
    <article className={`flex h-full flex-col bg-site-surface text-site-text transition-shadow hover:shadow-md ${boxClasses(node.props)}`}>
      <DesignTree node={design} parts={parts} className="flex-1" />
    </article>
  );
};

export default Card;
