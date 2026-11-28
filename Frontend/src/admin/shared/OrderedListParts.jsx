import Badge from '../../components/common/Badge';
import Tooltip from '../../components/common/Tooltip';
import SearchInput from '../../components/common/SearchInput';
import Dropdown from '../../components/common/DropDown';
import { STATUS_FILTERS, getDisplayState } from './orderedListUtils';

// Pieces shared by the ordered-list admin pages (Announcements, Banners).

/** Title with a "Default" badge. */
export const TitleCell = ({ item }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="font-medium text-gray-900 break-words">{item.title}</span>
    {item.isDefault && (
      <Badge variant="purple" size="sm">
        Default
      </Badge>
    )}
  </div>
);

/** Live / Scheduled / Expired / Hidden (see getDisplayState for the options). */
export const DisplayStateBadge = ({ item, ...options }) => {
  const state = getDisplayState(item, options);
  const badge = (
    <Badge variant={state.variant} size="sm" dot>
      {state.label}
    </Badge>
  );
  return state.hint ? <Tooltip content={state.hint}>{badge}</Tooltip> : badge;
};

/** Search by title + Visible / Hidden filter. */
export const ListToolbar = ({ searchText, onSearchChange, status, onStatusChange, noun }) => (
  <div className="flex flex-wrap items-end gap-3">
    <SearchInput value={searchText} onChange={onSearchChange} placeholder="Search by title" ariaLabel={`Search ${noun} by title`} maxWidth={320} />
    <Dropdown
      options={STATUS_FILTERS}
      value={status}
      onChange={(value) => onStatusChange(value || '')}
      placeholder="All"
      width={160}
      aria-label="Filter by visibility"
    />
  </div>
);
