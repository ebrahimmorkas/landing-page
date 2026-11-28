import InputField from '../../../components/common/InputField';
import Dropdown from '../../../components/common/DropDown';
import Checkbox from '../../../components/common/Checkbox';
import Button from '../../../components/common/Buttons';
import { LINK_HREF_MAX, LINK_LABEL_MAX } from './contentFields';

const OTHER = '__other__';

/**
 * One button: its text, where it goes (a page of the website, or any other
 * address typed in) and whether it opens in a new tab.
 *
 * @param {Object} props
 * @param {Object} props.value - { label, href, newTab }
 * @param {Function} props.onChange - (value) => void
 * @param {Function} props.onRemove
 * @param {Array} props.pages - [{ path, title }] the website's pages
 * @param {Object} props.errors - { label, href } messages
 * @param {string} props.idPrefix
 */
const LinkEditor = ({ value, onChange, onRemove, pages, errors = {}, idPrefix, disabled }) => {
  const isPage = pages.some((page) => page.path === value.href);
  const choice = isPage ? value.href : OTHER;
  const options = [
    ...pages.map((page) => ({ value: page.path, label: `${page.title} (${page.path})` })),
    { value: OTHER, label: 'Another address…' },
  ];

  return (
    <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <InputField
          id={`${idPrefix}-label`}
          label="Button text"
          required
          value={value.label}
          maxLength={LINK_LABEL_MAX}
          onChange={(e) => onChange({ ...value, label: e.target.value })}
          error={errors.label || ''}
          placeholder="e.g. Contact us"
          disabled={disabled}
        />
        <Dropdown
          id={`${idPrefix}-target`}
          label="Goes to"
          options={options}
          value={choice}
          onChange={(selected) => onChange({ ...value, href: selected === OTHER ? '' : selected })}
          disabled={disabled}
        />
      </div>
      {choice === OTHER && (
        <InputField
          id={`${idPrefix}-href`}
          label="Address"
          required
          value={value.href}
          maxLength={LINK_HREF_MAX}
          onChange={(e) => onChange({ ...value, href: e.target.value })}
          error={errors.href || ''}
          placeholder="https://…, mailto:…, tel:… or /about#team"
          helperText="A section of a page: the page address, # and the section id, e.g. /about#team."
          disabled={disabled}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Checkbox
          label="Open in a new tab"
          checked={!!value.newTab}
          onChange={(e) => onChange({ ...value, newTab: e.target.checked })}
          disabled={disabled}
        />
        <Button variant="ghost" size="sm" onClick={onRemove} disabled={disabled}>
          Remove button
        </Button>
      </div>
    </div>
  );
};

export default LinkEditor;
