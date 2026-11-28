import React from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

/**
 * A highly reusable Card Component
 *
 * @param {Object} props - Component properties
 * @param {React.ReactNode} props.children - Card body content
 * @param {string} props.title - Header title
 * @param {string} props.subtitle - Header subtitle, shown under the title
 * @param {React.ReactNode} props.headerActions - Content aligned to the right of the header (e.g. a Button or Dropdown)
 * @param {string} props.image - Image URL rendered at the top of the card
 * @param {string} props.imageAlt - Alt text for the image
 * @param {string|number} props.imageHeight - Image height: a Tailwind class ('h-48') or any CSS size (200, '40vh')
 * @param {React.ReactNode} props.footer - Footer content, visually separated from the body
 * @param {string} props.variant - Visual style (elevated, outlined, flat)
 * @param {string} props.padding - Body padding (none, sm, md, lg)
 * @param {boolean} props.hoverable - Lift the card and increase shadow on hover
 * @param {Function} props.onClick - Makes the whole card clickable/keyboard-focusable
 * @param {boolean} props.loading - Render a skeleton placeholder instead of content
 * @param {string} props.className - Additional CSS classes for the outer card
 * @param {string} props.bodyClassName - Additional CSS classes for the body wrapper
 * @param {string} props.imageFit - CSS object-fit for the image (cover, contain, ...)
 *
 * Style props (see shared/styleProps.js): width, height, bgColor, textColor,
 * borderColor, borderWidth, borderRadius, padding, boxShadow, hoverBgColor, ... style the card.
 * Parts for `styles` / `classNames`: image, header, title, subtitle, headerActions, body,
 * footer, skeleton.
 */
const Card = ({
  children,
  title = '',
  subtitle = '',
  headerActions = null,
  image = '',
  imageAlt = '',
  imageHeight = 'h-48',
  footer = null,
  variant = 'elevated',
  padding = 'md',
  hoverable = false,
  onClick,
  loading = false,
  className = '',
  bodyClassName = '',
  imageFit = 'cover',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const imageHeightIsClass = typeof imageHeight === 'string' && /^h-/.test(imageHeight);
  const variantClasses = {
    elevated: 'bg-white shadow-md',
    outlined: 'bg-white border border-gray-200',
    flat: 'bg-gray-50',
  };

  const paddingClasses = {
    none: '',
    sm: 'p-3',
    md: 'p-6',
    lg: 'p-8',
  };

  const interactiveClasses = onClick
    ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
    : '';
  const hoverClasses = hoverable ? 'transition-all duration-200 hover:shadow-xl hover:-translate-y-0.5' : '';

  const cardClasses = `
    rounded-xl overflow-hidden
    ${variantClasses[variant]} ${hoverClasses} ${interactiveClasses}
    ${stateClassName}
    ${className}
  `.trim().replace(/\s+/g, ' ');

  const hasHeader = title || subtitle || headerActions;

  const content = loading ? (
    <div {...part('skeleton', cx('animate-pulse space-y-3', paddingClasses[padding]))}>
      <div className="h-4 bg-gray-200 rounded w-3/4" />
      <div className="h-4 bg-gray-200 rounded w-full" />
      <div className="h-4 bg-gray-200 rounded w-5/6" />
    </div>
  ) : (
    <>
      {image && (
        <img
          src={image}
          alt={imageAlt}
          {...part('image', cx('w-full', imageHeightIsClass && imageHeight), {
            objectFit: imageFit,
            ...(imageHeightIsClass ? {} : { height: toCssValue('height', imageHeight) }),
          })}
        />
      )}

      {hasHeader && (
        <div {...part('header', cx('flex items-start justify-between gap-4', paddingClasses[padding], padding !== 'none' && 'pb-0'))}>
          <div className="min-w-0">
            {title && <h3 {...part('title', cx('text-lg font-semibold truncate', !style.color && 'text-gray-900'))}>{title}</h3>}
            {subtitle && <p {...part('subtitle', cx('text-sm truncate', !style.color && 'text-gray-500'))}>{subtitle}</p>}
          </div>
          {headerActions && <div {...part('headerActions', 'flex-shrink-0')}>{headerActions}</div>}
        </div>
      )}

      {children && <div {...part('body', cx(paddingClasses[padding], bodyClassName))}>{children}</div>}

      {footer && (
        <div {...part('footer', cx('border-t border-gray-100 bg-gray-50', paddingClasses[padding]))}>{footer}</div>
      )}
    </>
  );

  return (
    <div
      className={cardClasses}
      style={style}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
      {...restProps}
    >
      {content}
    </div>
  );
};

export default Card;
