import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../components/common/Toast';
import { isToastableError } from './orderedListUtils';

const SEARCH_DELAY_MS = 300;

/**
 * The data side of an admin list page with a summary (usage, limits, the
 * default) and one paginated, filterable, searchable list. The module's api
 * must have getSummary(options) and list({ page, limit, status, search }, options),
 * the list answering { [listKey]: rows, pagination }.
 *
 * Returns { summary, rows, pagination, isListLoading, query, setQuery,
 *   searchText, setSearchText, refresh, busyId, setBusyId, runRowAction, showError }.
 * runRowAction(id, action, successMessage) marks the row busy, runs the
 * request, shows a toast and reloads.
 */
export const useOrderedListPage = ({ api, listKey, pageSize = 10 }) => {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState({ rows: [], pagination: null });
  // Which request the shown list belongs to; loading = the current one hasn't answered yet.
  const [loadedKey, setLoadedKey] = useState(null);
  const [query, setQuery] = useState({ page: 1, status: '', search: '' });
  const [searchText, setSearchText] = useState('');
  // Bumped after every change, to load the list and the summary again.
  const [version, setVersion] = useState(0);
  const [busyId, setBusyId] = useState(null);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const showError = useCallback(
    (err) => {
      if (isToastableError(err)) toast.error(err?.message || 'Something went wrong.');
    },
    [toast],
  );

  useEffect(() => {
    const controller = new AbortController();
    api.getSummary({ signal: controller.signal }).then(setSummary).catch(showError);
    return () => controller.abort();
  }, [api, version, showError]);

  const requestKey = `${query.page}|${query.status}|${query.search}|${version}`;
  const isListLoading = loadedKey !== requestKey;
  useEffect(() => {
    const controller = new AbortController();
    api
      .list({ page: query.page, limit: pageSize, status: query.status, search: query.search }, { signal: controller.signal })
      .then((data) => {
        const rows = data[listKey] || [];
        // The last row of a page was deleted -> show the previous page.
        if (rows.length === 0 && query.page > 1) {
          setQuery((q) => ({ ...q, page: q.page - 1 }));
          return;
        }
        setList({ rows, pagination: data.pagination });
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        showError(err);
        setLoadedKey(requestKey);
      });
    return () => controller.abort();
  }, [api, listKey, pageSize, query, requestKey, showError]);

  // Search as you type, without a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((q) => (q.search === searchText.trim() ? q : { ...q, page: 1, search: searchText.trim() }));
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  const runRowAction = async (id, action, successMessage) => {
    setBusyId(id);
    try {
      await action();
      if (successMessage) toast.success(successMessage);
      refresh();
    } catch (err) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  return {
    summary,
    rows: list.rows,
    pagination: list.pagination,
    isListLoading,
    query,
    setQuery,
    searchText,
    setSearchText,
    refresh,
    busyId,
    setBusyId,
    runRowAction,
    showError,
    toast,
  };
};

export default useOrderedListPage;
