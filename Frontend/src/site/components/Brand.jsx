import { Link } from 'react-router-dom';
import { useSite } from '../SiteContext';

/** The vendor's logo and company name (CompanySettings), linking home. */
const Brand = ({ size = 'md', showName = true, className = '' }) => {
  const { companySettings } = useSite();
  const name = companySettings?.companyName || '';
  const logo = companySettings?.companyLogo;
  const logoSize = size === 'lg' ? 'h-12 max-w-[10rem]' : 'h-9 max-w-[8rem]';

  return (
    <Link to="/" className={`flex min-w-0 items-center gap-3 ${className}`}>
      {logo?.url && (
        <img
          src={logo.url}
          alt={showName ? '' : name}
          width={logo.width || undefined}
          height={logo.height || undefined}
          className={`${logoSize} w-auto shrink-0 object-contain`}
        />
      )}
      {showName && name && (
        <span className={`truncate font-site-heading font-semibold text-site-heading ${size === 'lg' ? 'text-xl' : 'text-lg'}`}>
          {name}
        </span>
      )}
    </Link>
  );
};

export default Brand;
