import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Dropdown from '../../components/common/DropDown';
import Alert from '../../components/common/Alert';
import { formatDateTime } from '../../utils/dateTime';
import { isInFuture } from './orderedListUtils';
import { STATUS } from '../constants';

const SEARCH_DELAY_MS = 300;

/**
 * Deleting the default record (announcement, banner...): the vendor first
 * picks which record becomes the new default, then both happen in one request.
 *
 * @param {Object} props
 * @param {Object} props.item - The default record being deleted ({ _id, title })
 * @param {string} props.noun - What it is, lower case ('announcement', 'banner')
 * @param {Function} props.lookup - ({ search, excludeId }, { signal }) => Promise<[{ _id, title, precedence, status, startDate }]>
 * @param {Function} props.remove - (id, newDefaultId) => Promise
 * @param {Function} props.onCancel
 * @param {Function} props.onDeleted
 */
const ChooseNewDefaultDialog = ({ item, noun, lookup, remove, onCancel, onDeleted }) => {
  const [options, setOptions] = useState([]);
  const [search, setSearch] = useState('');
  // The chosen record itself, so it stays known while the search changes the options.
  const [selected, setSelected] = useState(null);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  // Server-side search (the list is never loaded whole), debounced.
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setOptions(await lookup({ search, excludeId: item._id }, { signal: controller.signal }));
      } catch (err) {
        if (err?.name !== 'AbortError') setError(err?.message || `Could not load the ${noun}s.`);
      } finally {
        if (!controller.signal.aborted) setIsLoadingOptions(false);
      }
    }, search ? SEARCH_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, item._id, lookup, noun]);

  const dropdownOptions = useMemo(
    () =>
      options.map((option) => ({
        value: option._id,
        label: `#${option.precedence} · ${option.title}${option.status === STATUS.INACTIVE ? ' (hidden)' : ''}${
          isInFuture(option.startDate) ? ' (scheduled)' : ''
        }`,
      })),
    [options],
  );

  const selectedId = selected?._id || '';
  const handleSelect = (value) =>
    setSelected(options.find((option) => option._id === value) || (value === selectedId ? selected : null));

  const handleDelete = async () => {
    setIsDeleting(true);
    setError('');
    try {
      await remove(item._id, selectedId);
      onDeleted();
    } catch (err) {
      if (err?.statusCode && err.statusCode < 500 && err.statusCode !== 403) setError(err.message);
      setIsDeleting(false);
    }
  };

  return (
    <ConfirmDialog
      isOpen
      variant="danger"
      title={`Delete the default ${noun}?`}
      message={
        <p>
          “{item.title}” is your default {noun}. Choose which {noun} becomes the default, then it will be deleted.
        </p>
      }
      confirmLabel="Make default & delete"
      confirmDisabled={!selectedId}
      loading={isDeleting}
      onConfirm={handleDelete}
      onCancel={onCancel}
    >
      <Dropdown
        label={`New default ${noun}`}
        required
        searchable
        placeholder={isLoadingOptions ? 'Loading…' : `Choose a${/^[aeiou]/.test(noun) ? 'n' : ''} ${noun}`}
        searchPlaceholder="Search by title"
        noOptionsText={isLoadingOptions ? 'Loading…' : `No ${noun}s found`}
        options={dropdownOptions}
        value={selectedId}
        onChange={handleSelect}
        onSearchChange={setSearch}
      />
      {selected?.status === STATUS.INACTIVE && (
        <Alert variant="info" className="mt-3">
          This {noun} is hidden, so the website will show no default until you make it visible.
        </Alert>
      )}
      {selected && isInFuture(selected.startDate) && (
        <Alert variant="warning" className="mt-3">
          This {noun} starts on {formatDateTime(selected.startDate)}. Until then visitors will see no default {noun}.
        </Alert>
      )}
      {error && (
        <Alert variant="error" className="mt-3">
          {error}
        </Alert>
      )}
    </ConfirmDialog>
  );
};

export default ChooseNewDefaultDialog;
