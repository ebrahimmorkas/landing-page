import React from 'react';
import Button from '../Buttons';
import { splitStyleProps, cx } from '../shared/styleProps';

/**
 * Contextual action bar shown above a Table when rows are selected via its
 * checkbox column - the multi-select equivalent of the table's per-row
 * Actions column, which the page hides itself (by passing `actions={[]}` to
 * Table) whenever a selection is active.
 *
 * @param {Object} props
 * @param {number} props.selectedCount - Total number of currently selected rows
 * @param {Function} props.onClear - Clears the current selection
 * @param {Array} props.actions - Bulk action definitions:
 *   {
 *     key: string,
 *     label: string,             // include the count in the label, e.g. `Mark Active (2)`
 *     icon: ReactNode,
 *     variant: string,           // passed straight to Button
 *     onClick: () => void,
 *     loading: boolean,
 *     disabled: boolean,
 *     hidden: boolean,           // e.g. no eligible rows for this action, or feature not enabled for vendor
 *     ...anyButtonProps          // e.g. bgColor, textColor, size - passed to the Button
 *   }
 * @param {Function} props.countText - (count) => string, default "N selected"
 * @param {string} props.clearText - Text of the clear button
 * @param {string} props.className - Additional CSS classes
 *
 * Style props (see shared/styleProps.js): bgColor, textColor, borderColor, borderRadius,
 * padding, margin, ... style the bar.
 * Parts for `styles` / `classNames`: count, clearButton, actions.
 */
const BulkActionBar = ({
  selectedCount = 0,
  onClear,
  actions = [],
  countText = (count) => `${count} selected`,
  clearText = 'Clear',
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  if (selectedCount === 0) return null;

  const visibleActions = actions.filter((action) => !action.hidden);

  return (
    <div
      className={cx('flex flex-wrap items-center gap-3 mb-4 px-4 py-3 rounded-lg border border-blue-200 bg-blue-50', stateClassName, className)}
      style={style}
      {...restProps}
    >
      <span {...part('count', cx('text-sm font-medium', !style.color && 'text-blue-900'))}>
        {countText(selectedCount)}
      </span>

      <button
        type="button"
        onClick={onClear}
        {...part('clearButton', 'text-sm font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 focus:outline-none cursor-pointer')}
      >
        {clearText}
      </button>

      <div {...part('actions', 'flex flex-wrap items-center gap-2 sm:ml-auto')}>
        {visibleActions.map(({ key, label, icon, hidden: _hidden, variant, ...buttonProps }) => (
          <Button key={key} size="sm" variant={variant || 'secondary'} leftIcon={icon} {...buttonProps}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
};

export default BulkActionBar;
