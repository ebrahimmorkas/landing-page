import { Link } from 'react-router-dom';
import { useSite } from '../SiteContext';
import { textSizeClass } from '../design/designUtils';

const LOGO_SIZES = Object.freeze({
  sm: 'h-7 max-w-[6rem]',
  md: 'h-9 max-w-[8rem]',
  lg: 'h-12 max-w-[10rem]',
  xl: 'h-16 max-w-[14rem]',
});

/**
 * The vendor's logo and / or company name (CompanySettings), linking home.
 * Used by the brand, logo and name parts of the Navbar, Sidebar and Footer.
 *
 * @param {Object} props
 * @param {string} props.logoSize - sm | md | lg | xl
 * @param {string} props.textSize - Size of the name (TEXT_SIZES)
 * @param {boolean} props.showLogo
 * @param {boolean} props.showName
 */
const Brand = ({ logoSize = 'md', textSize = 'lg', showLogo = true, showName = true, className = '' }) => {
  const { companySettings } = useSite();
  const name = companySettings?.companyName || '';
  const logo = showLogo ? companySettings?.companyLogo : null;
  if (!logo?.url && !(showName && name)) return null;

  return (
    <Link to="/" className={`inline-flex min-w-0 items-center gap-3 ${className}`}>
      {logo?.url && (
        <img
          src={logo.url}
          alt={showName ? '' : name}
          width={logo.width || undefined}
          height={logo.height || undefined}
          className={`${LOGO_SIZES[logoSize] || LOGO_SIZES.md} w-auto shrink-0 object-contain`}
        />
      )}
      {showName && name && (
        <span className={`truncate font-site-heading font-semibold text-site-heading ${textSizeClass(textSize, 'lg')}`}>
          {name}
        </span>
      )}
    </Link>
  );
};

export default Brand;
