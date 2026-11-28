import React, { useState, useMemo } from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

// Fixed class names (Tailwind can't see classes built at runtime like `text-${align}`).
const ALIGN_CLASSES = { left: 'text-left', center: 'text-center', right: 'text-right' };

// Resolve a value that may be a function of the row.
const call = (valueOrFn, ...args) => (typeof valueOrFn === 'function' ? valueOrFn(...args) : valueOrFn);

/**
 * A highly reusable Table Component
 *
 * @param {Object} props - Component properties
 * @param {Array} props.columns - Column definitions
 *   Each column: {
 *     key: string,              // property on the row object (or a unique key if using `render`)
 *     label: string,            // header text
 *     render: (row, value) => ReactNode,  // optional custom cell renderer
 *     sortable: boolean,        // enable sorting on this column
 *     sortFn: (a, b) => number, // optional custom sort comparator
 *     align: 'left' | 'center' | 'right',
 *     width: string,            // e.g. '120px', '20%'
 *     className: string | (row) => string,  // extra classes for cells in this column
 *     headerClassName: string,  // extra classes for the header cell
 *     cellStyle: object | (row) => object,  // inline styles for cells in this column
 *     headerStyle: object,      // inline styles for the header cell
 *   }
 * @param {Array} props.data - Array of row data objects
 * @param {string} props.keyField - Property to use as the unique row key (default 'id')
 * @param {Function} props.getRowKey - Alternative to keyField: (row, index) => key
 * @param {Array} props.actions - Array of row action definitions, rendered as buttons in an "Actions" column
 *   Each action: {
 *     label: string,
 *     icon: ReactNode,
 *     onClick: (row) => void,
 *     className: string,        // classes applied on top of the variant classes
 *     variant: 'primary' | 'secondary' | 'danger' | 'ghost' (default 'secondary'),
 *     show: (row) => boolean,   // conditionally show this action per-row
 *     disabled: (row) => boolean,
 *   }
 * @param {React.ComponentType} props.ActionButton - Optional custom button component to render each action instead
 *   of the built-in button. Receives props: { action, row, children, className, disabled, onClick }
 *   Pass your own Button component here to keep actions consistent with the rest of your app.
 * @param {boolean} props.selectable - Show row checkboxes for selection
 * @param {Array} props.selectedKeys - Controlled array of selected row keys
 * @param {Function} props.onSelectionChange - (selectedKeys: Array) => void
 * @param {boolean} props.loading - Show loading state
 * @param {ReactNode} props.loadingComponent - Custom loading content
 * @param {string} props.emptyMessage - Message shown when data is empty
 * @param {ReactNode} props.emptyComponent - Custom empty-state content
 * @param {boolean} props.striped - Zebra-stripe rows
 * @param {boolean} props.hoverable - Highlight row on hover
 * @param {boolean} props.bordered - Add borders around cells
 * @param {boolean} props.compact - Reduce cell padding
 * @param {number} props.pageSize - Rows per page (omit to disable pagination)
 * @param {*} props.resetPageOn - Jump back to page 1 whenever this value changes (e.g. a search term).
 *   Sorting is left alone.
 * @param {string} props.className - Extra classes for the outer wrapper
 * @param {string} props.tableClassName - Extra classes for the <table> element
 * @param {Function} props.onRowClick - (row) => void
 * @param {string} props.caption - Optional table caption (visually hidden, for accessibility) or title
 * @param {Function} props.rowClassName - (row, index) => string, extra classes per row
 * @param {Function} props.rowStyle - (row, index) => object, inline styles per row
 * @param {string} props.headerBgColor - Header background
 * @param {string} props.headerTextColor - Header text color
 * @param {string} props.stripeColor - Background of striped (odd) rows
 * @param {string} props.hoverRowColor - Row background on hover
 * @param {string} props.selectedRowColor - Background of selected rows
 * @param {string} props.cellBorderColor - Color of the row/cell dividers
 * @param {string} props.accentColor - Color of the selection checkboxes
 * @param {string} props.actionsLabel - Header text of the actions column
 * @param {string} props.loadingText - Text shown while loading (when no loadingComponent)
 * @param {string} props.previousText - Pager "Previous" text
 * @param {string} props.nextText - Pager "Next" text
 * @param {Function} props.pageInfoText - (page, totalPages, totalRows) => string for the pager
 * @param {Function} props.onRowDrop - Turns on drag & drop reordering: (draggedRow, targetRow) => void,
 *   called when a row is dropped on another row. A drag handle column (⠿) is added. The table
 *   doesn't reorder `data` itself - the caller saves the new order and passes the new data.
 * @param {Function} props.canDragRow - (row) => boolean, rows that may be dragged (default: all)
 * @param {string} props.dragHandleLabel - Accessible label / tooltip of the drag handle
 *
 * Style props (see shared/styleProps.js): width, maxHeight, bgColor, textColor, borderColor,
 * borderRadius, fontSize, margin, ... style the outer wrapper.
 * Parts for `styles` / `classNames`: table, header, headerCell, body, row, cell,
 * actionsHeader, actionsCell, message (loading/empty cell), footer, pageInfo, pageButton.
 */
const Table = ({
  columns = [],
  data = [],
  keyField = 'id',
  getRowKey,
  actions = [],
  ActionButton,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  loading = false,
  loadingComponent = null,
  emptyMessage = 'No data available',
  emptyComponent = null,
  striped = true,
  hoverable = true,
  bordered = false,
  compact = false,
  pageSize = null,
  resetPageOn,
  className = '',
  tableClassName = '',
  onRowClick,
  caption = '',
  rowClassName,
  rowStyle,
  headerBgColor,
  headerTextColor,
  stripeColor,
  hoverRowColor,
  selectedRowColor,
  cellBorderColor,
  accentColor,
  actionsLabel = 'Actions',
  loadingText = 'Loading...',
  previousText = 'Previous',
  nextText = 'Next',
  pageInfoText = (current, total, rows) => `Page ${current} of ${total} \u00b7 ${rows} rows`,
  onRowDrop,
  canDragRow,
  dragHandleLabel = 'Drag to reorder',
  ...props
}) => {
  const isReorderable = typeof onRowDrop === 'function';
  // Key of the row being dragged and of the row it is over (drop indicator).
  const [dragKey, setDragKey] = useState(null);
  const [dropKey, setDropKey] = useState(null);
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const checkboxStyle = accentColor ? { accentColor } : undefined;
  const dividerStyle = cellBorderColor ? { borderColor: cellBorderColor } : undefined;
  const [internalSelected, setInternalSelected] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [page, setPage] = useState(1);

  // Adjusting state while rendering (not in an effect) is React's recommended way to reset
  // state when a prop changes - it avoids a render with the stale page.
  const [lastResetKey, setLastResetKey] = useState(resetPageOn);
  if (resetPageOn !== lastResetKey) {
    setLastResetKey(resetPageOn);
    setPage(1);
  }

  const isSelectionControlled = selectedKeys !== undefined;
  const currentSelected = isSelectionControlled ? selectedKeys : internalSelected;

  const resolveRowKey = (row, index) =>
    getRowKey ? getRowKey(row, index) : row[keyField] ?? index;

  // Default action variant styles, matching InputField's blue focus-ring language
  const actionVariants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
    secondary: 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 focus:ring-blue-500',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
    ghost: 'bg-transparent text-gray-600 hover:bg-gray-100 focus:ring-blue-500',
  };

  /**
   * Sorting
   */
  const sortedData = useMemo(() => {
    if (!sortConfig.key) return data;

    const column = columns.find((col) => col.key === sortConfig.key);
    if (!column) return data;

    const sorted = [...data].sort((a, b) => {
      if (column.sortFn) return column.sortFn(a, b);

      const valA = a[column.key];
      const valB = b[column.key];

      if (valA == null) return 1;
      if (valB == null) return -1;
      if (typeof valA === 'number' && typeof valB === 'number') return valA - valB;

      return String(valA).localeCompare(String(valB));
    });

    return sortConfig.direction === 'asc' ? sorted : sorted.reverse();
  }, [data, sortConfig, columns]);

  /**
   * Pagination
   */
  const totalPages = pageSize ? Math.max(1, Math.ceil(sortedData.length / pageSize)) : 1;
  // Clamp rather than trust `page`: when the caller filters `data` down (e.g. a
  // search box) the stored page can end up past the last one and would render empty.
  const currentPage = Math.min(page, totalPages);
  const pagedData = pageSize
    ? sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : sortedData;

  const handleSort = (column) => {
    if (!column.sortable) return;
    setSortConfig((prev) => {
      if (prev.key !== column.key) return { key: column.key, direction: 'asc' };
      if (prev.direction === 'asc') return { key: column.key, direction: 'desc' };
      return { key: null, direction: 'asc' };
    });
  };

  /**
   * Selection
   */
  const updateSelection = (next) => {
    if (!isSelectionControlled) setInternalSelected(next);
    if (onSelectionChange) onSelectionChange(next);
  };

  const toggleRow = (key) => {
    const next = currentSelected.includes(key)
      ? currentSelected.filter((k) => k !== key)
      : [...currentSelected, key];
    updateSelection(next);
  };

  const allVisibleKeys = pagedData.map((row, i) => resolveRowKey(row, i));
  const allVisibleSelected =
    allVisibleKeys.length > 0 && allVisibleKeys.every((k) => currentSelected.includes(k));

  const toggleAll = () => {
    if (allVisibleSelected) {
      updateSelection(currentSelected.filter((k) => !allVisibleKeys.includes(k)));
    } else {
      updateSelection([...new Set([...currentSelected, ...allVisibleKeys])]);
    }
  };

  const cellPadding = compact ? 'px-3 py-1.5' : 'px-4 py-2.5';
  const borderClasses = bordered ? 'border border-gray-200' : '';

  /**
   * Renders a single action as either a custom ActionButton or the built-in default button
   */
  const renderAction = (action, row, index) => {
    if (action.show && !action.show(row)) return null;
    const isDisabled = action.disabled ? action.disabled(row) : false;

    const baseClasses =
      'inline-flex items-center gap-1 text-sm font-medium rounded-lg px-2.5 py-1.5 transition-all duration-200 focus:outline-none focus:ring-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
    const variantClasses = actionVariants[action.variant] || actionVariants.secondary;
    const combinedClasses = `${baseClasses} ${variantClasses} ${action.className || ''}`;

    if (ActionButton) {
      // Pass the action's own props straight through, so ActionButton can be any
      // Button component that already understands variant/size/shape/leftIcon/etc.
      // Anything not recognized by your Button is simply ignored as an extra prop.
      const { label, icon, onClick, show: _show, disabled: _disabled, ...restActionProps } = action;
      return (
        <ActionButton
          key={label || index}
          variant={action.variant}
          leftIcon={icon}
          disabled={isDisabled}
          onClick={(e) => {
            e?.stopPropagation?.();
            onClick(row);
          }}
          {...restActionProps}
        >
          {label}
        </ActionButton>
      );
    }

    return (
      <button
        key={action.label || index}
        type="button"
        disabled={isDisabled}
        className={combinedClasses}
        onClick={(e) => {
          e.stopPropagation();
          action.onClick(row);
        }}
      >
        {action.icon}
        {action.label}
      </button>
    );
  };

  const colSpan = columns.length + (selectable ? 1 : 0) + (actions.length > 0 ? 1 : 0) + (isReorderable ? 1 : 0);

  /**
   * Drag & drop reordering (only when onRowDrop is given)
   */
  const endDrag = () => {
    setDragKey(null);
    setDropKey(null);
  };

  const getDragProps = (row, rowKey) => {
    if (!isReorderable) return {};
    const draggable = !canDragRow || canDragRow(row);
    return {
      draggable,
      onDragStart: (e) => {
        if (!draggable) return;
        setDragKey(rowKey);
        e.dataTransfer.effectAllowed = 'move';
        // Firefox needs some data set to start a drag.
        e.dataTransfer.setData('text/plain', String(rowKey));
      },
      onDragOver: (e) => {
        if (dragKey === null || dragKey === rowKey) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dropKey !== rowKey) setDropKey(rowKey);
      },
      onDragLeave: () => {
        if (dropKey === rowKey) setDropKey(null);
      },
      onDrop: (e) => {
        e.preventDefault();
        const dragged = pagedData.find((r, i) => resolveRowKey(r, i) === dragKey);
        endDrag();
        if (dragged && dragKey !== rowKey) onRowDrop(dragged, row);
      },
      onDragEnd: endDrag,
    };
  };

  return (
    <div
      className={cx('w-full overflow-x-auto rounded-lg border border-gray-200', style.maxHeight && 'overflow-y-auto', stateClassName, className)}
      style={style}
      {...restProps}
    >
      <table {...part('table', cx('min-w-full divide-y divide-gray-200', tableClassName))}>
        {caption && <caption className="sr-only">{caption}</caption>}

        <thead
          {...part('header', cx(!headerBgColor && 'bg-gray-50'), {
            ...(headerBgColor ? { backgroundColor: headerBgColor } : {}),
            ...(headerTextColor ? { color: headerTextColor } : {}),
          })}
        >
          <tr className="divide-x divide-gray-200">
            {isReorderable && (
              <th className={`${cellPadding} w-8`}>
                <span className="sr-only">{dragHandleLabel}</span>
              </th>
            )}
            {selectable && (
              <th className={`${cellPadding} w-10`}>
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAll}
                  style={checkboxStyle}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  aria-label="Select all rows"
                />
              </th>
            )}

            {columns.map((column) => (
              <th
                key={column.key}
                style={{
                  ...(column.width ? { width: column.width } : {}),
                  ...dividerStyle,
                  ...part('headerCell').style,
                  ...column.headerStyle,
                }}
                onClick={() => handleSort(column)}
                className={cx(
                  cellPadding,
                  ALIGN_CLASSES[column.align] || ALIGN_CLASSES.left,
                  'text-xs font-semibold uppercase tracking-wider',
                  !headerTextColor && 'text-gray-600',
                  borderClasses,
                  column.sortable && 'cursor-pointer select-none hover:bg-gray-100',
                  part('headerCell').className,
                  column.headerClassName,
                )}
              >
                <span className="inline-flex items-center gap-1">
                  {column.label}
                  {column.sortable && (
                    <span className={headerTextColor ? 'opacity-60' : 'text-gray-400'}>
                      {sortConfig.key === column.key
                        ? sortConfig.direction === 'asc'
                          ? '▲'
                          : '▼'
                        : '↕'}
                    </span>
                  )}
                </span>
              </th>
            ))}

            {actions.length > 0 && (
              <th
                {...part(
                  'actionsHeader',
                  cx(cellPadding, 'text-right text-xs font-semibold uppercase tracking-wider', !headerTextColor && 'text-gray-600'),
                  dividerStyle,
                )}
              >
                {actionsLabel}
              </th>
            )}
          </tr>
        </thead>

        <tbody {...part('body', cx('divide-y divide-gray-100', !style.backgroundColor && 'bg-white'))}>
          {loading ? (
            <tr>
              <td colSpan={colSpan} {...part('message', cx(cellPadding, 'text-center text-gray-500'))}>
                {loadingComponent || loadingText}
              </td>
            </tr>
          ) : pagedData.length === 0 ? (
            <tr>
              <td colSpan={colSpan} {...part('message', cx(cellPadding, 'text-center text-gray-500'))}>
                {emptyComponent || emptyMessage}
              </td>
            </tr>
          ) : (
            pagedData.map((row, rowIndex) => {
              const rowKey = resolveRowKey(row, rowIndex);
              const isSelected = currentSelected.includes(rowKey);
              const isStriped = striped && rowIndex % 2 === 1;
              const rowBg = isSelected ? selectedRowColor : isStriped ? stripeColor : undefined;

              return (
                <tr
                  key={rowKey}
                  {...getDragProps(row, rowKey)}
                  onClick={() => onRowClick && onRowClick(row)}
                  className={cx(
                    'divide-x divide-gray-100 transition-colors duration-150',
                    dragKey === rowKey && 'opacity-50',
                    dropKey === rowKey && 'outline-2 -outline-offset-2 outline-blue-500',
                    isStriped && !stripeColor && 'bg-gray-50',
                    hoverable && (hoverRowColor ? 'ui-hover-bg' : 'hover:bg-blue-50'),
                    isSelected && !selectedRowColor && 'bg-blue-50',
                    onRowClick && 'cursor-pointer',
                    part('row').className,
                    rowClassName?.(row, rowIndex),
                  )}
                  style={{
                    ...(rowBg ? { backgroundColor: rowBg } : {}),
                    ...(hoverable && hoverRowColor ? { '--ui-hover-bg': hoverRowColor } : {}),
                    ...dividerStyle,
                    ...part('row').style,
                    ...rowStyle?.(row, rowIndex),
                  }}
                >
                  {isReorderable && (
                    <td className={cx(cellPadding, 'text-center text-gray-400 select-none')}>
                      {(!canDragRow || canDragRow(row)) && (
                        <span className="cursor-grab active:cursor-grabbing" title={dragHandleLabel} aria-label={dragHandleLabel}>
                          ⠿
                        </span>
                      )}
                    </td>
                  )}
                  {selectable && (
                    <td className={cellPadding} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(rowKey)}
                        style={checkboxStyle}
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        aria-label={`Select row ${rowIndex + 1}`}
                      />
                    </td>
                  )}

                  {columns.map((column) => {
                    const value = row[column.key];
                    return (
                      <td
                        key={column.key}
                        className={cx(
                          cellPadding,
                          !style.fontSize && 'text-sm',
                          !style.color && 'text-gray-700',
                          ALIGN_CLASSES[column.align] || ALIGN_CLASSES.left,
                          borderClasses,
                          part('cell').className,
                          call(column.className, row),
                        )}
                        style={{ ...dividerStyle, ...part('cell').style, ...call(column.cellStyle, row) }}
                      >
                        {column.render ? column.render(row, value) : value}
                      </td>
                    );
                  })}

                  {actions.length > 0 && (
                    <td {...part('actionsCell', cx(cellPadding, 'text-right'), dividerStyle)}>
                      <div className="flex items-center justify-end gap-2">
                        {actions.map((action, i) => renderAction(action, row, i))}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {pageSize && totalPages > 1 && (
        <div {...part('footer', 'flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-200')}>
          <span {...part('pageInfo', 'text-sm text-gray-600')}>
            {pageInfoText(currentPage, totalPages, sortedData.length)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              {...part('pageButton', 'px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500')}
            >
              {previousText}
            </button>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              {...part('pageButton', 'px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500')}
            >
              {nextText}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Table;