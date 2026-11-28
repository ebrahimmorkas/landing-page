import { useState } from 'react';
import Table from '../../../components/common/tables';
import Pagination from '../../../components/common/Pagination';
import Button from '../../../components/common/Buttons';
import Switch from '../../../components/common/Switch';
import Alert from '../../../components/common/Alert';
import Tooltip from '../../../components/common/Tooltip';
import EmptyState from '../../../components/common/EmptyState';
import Skeleton from '../../../components/common/Skeleton';
import { useConfirm } from '../../../components/common/ConfirmDialog';
import { useAuth } from '../../auth/useAuth';
import { ACTIONS, MODULE_CODES, STATUS } from '../../constants';
import { useOrderedListPage } from '../../shared/useOrderedListPage';
import { scheduleColumns } from '../../shared/orderedListUtils';
import { DisplayStateBadge, ListToolbar, TitleCell } from '../../shared/OrderedListParts';
import { deleteConfirm, hideLastConfirm, makeDefaultConfirm } from '../../shared/orderedListConfirms';
import OrderControls from '../../shared/OrderControls';
import UsageBar from '../../shared/UsageBar';
import ChooseNewDefaultDialog from '../../shared/ChooseNewDefaultDialog';
import { announcementApi } from './announcementApi';
import AnnouncementFormModal from './AnnouncementFormModal';

const PAGE_SIZE = 10;
const NOUN = ['announcement', 'announcements'];

const AnnouncementsPage = () => {
  const { can } = useAuth();
  const [confirm, confirmDialog] = useConfirm();
  const canCreate = can(MODULE_CODES.ANNOUNCEMENTS, ACTIONS.CREATE);
  const canUpdate = can(MODULE_CODES.ANNOUNCEMENTS, ACTIONS.UPDATE);
  const canDelete = can(MODULE_CODES.ANNOUNCEMENTS, ACTIONS.DELETE);

  const {
    summary, rows, pagination, isListLoading, query, setQuery, searchText, setSearchText,
    refresh, busyId, setBusyId, runRowAction, showError, toast,
  } = useOrderedListPage({ api: announcementApi, listKey: 'announcements', pageSize: PAGE_SIZE });
  const [form, setForm] = useState(null); // null | { announcement: null } (new) | { announcement } (edit)
  const [deletingDefault, setDeletingDefault] = useState(null);
  const isBusy = busyId !== null;

  const toggleVisibility = async (row) => {
    const hide = row.status === STATUS.ACTIVE;
    if (hide && summary?.activeCount === 1 && !(await confirm(hideLastConfirm(NOUN)))) return;
    await runRowAction(
      row._id,
      () => announcementApi.changeStatus(row._id, hide ? STATUS.INACTIVE : STATUS.ACTIVE),
      hide ? 'Announcement hidden' : 'Announcement visible',
    );
  };

  const makeDefault = async (row) => {
    if (!(await confirm(makeDefaultConfirm(row, summary?.defaultAnnouncement, NOUN)))) return;
    await runRowAction(row._id, () => announcementApi.makeDefault(row._id), 'Default announcement changed');
  };

  const deleteAnnouncement = async (row) => {
    if (row.isDefault && summary?.usedCount > 1) {
      setDeletingDefault(row);
      return;
    }
    const isLastVisible = row.status === STATUS.ACTIVE && summary?.activeCount === 1;
    if (!(await confirm(deleteConfirm(row, { isOnly: summary?.usedCount === 1, isLastVisible }, NOUN)))) return;
    await runRowAction(row._id, () => announcementApi.remove(row._id), 'Announcement deleted');
  };

  const moveTo = (row, precedence) =>
    runRowAction(row._id, () => announcementApi.changePrecedence(row._id, precedence), 'Order updated');

  const openEdit = async (row) => {
    setBusyId(row._id);
    try {
      setForm({ announcement: await announcementApi.get(row._id) });
    } catch (err) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaved = (saved, isNew) => {
    setForm(null);
    toast.success(isNew ? 'Announcement created' : 'Announcement saved');
    refresh();
  };

  const used = summary?.usedCount ?? 0;
  const allowed = summary?.allowedCount ?? 0;
  const isLimitReached = !!summary && used >= allowed;

  const columns = [
    {
      key: 'precedence',
      label: 'Order',
      width: '110px',
      render: (row) => (
        <OrderControls
          precedence={row.precedence}
          total={used}
          title={row.title}
          canMove={canUpdate}
          disabled={isBusy}
          onMove={(precedence) => moveTo(row, precedence)}
        />
      ),
    },
    { key: 'title', label: 'Title', render: (row) => <TitleCell item={row} /> },
    ...scheduleColumns,
    { key: 'state', label: 'On website', render: (row) => <DisplayStateBadge item={row} /> },
    {
      key: 'status',
      label: 'Visible',
      render: (row) => (
        <Switch
          size="sm"
          checked={row.status === STATUS.ACTIVE}
          disabled={!canUpdate || isBusy}
          onChange={() => toggleVisibility(row)}
          aria-label={row.status === STATUS.ACTIVE ? `Hide "${row.title}"` : `Show "${row.title}"`}
        />
      ),
    },
  ];

  const actions = [
    ...(canUpdate
      ? [
          { label: 'Edit', onClick: openEdit, disabled: () => isBusy },
          { label: 'Make default', onClick: makeDefault, show: (row) => !row.isDefault, disabled: () => isBusy },
        ]
      : []),
    ...(canDelete ? [{ label: 'Delete', variant: 'danger', onClick: deleteAnnouncement, disabled: () => isBusy }] : []),
  ];

  const isFiltered = !!(query.status || query.search);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-600">Messages shown on your website, in order of precedence (1 first).</p>
        </div>
        {canCreate && (
          <Tooltip content="You have used every announcement in your plan. Delete one to add another." disabled={!isLimitReached}>
            <Button onClick={() => setForm({ announcement: null })} disabled={!summary || isLimitReached}>
              + New announcement
            </Button>
          </Tooltip>
        )}
      </div>

      {summary ? (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <UsageBar used={used} allowed={allowed} noun="announcements" />
          <p className="mt-2 text-xs text-gray-500">Visible and hidden announcements count towards your plan; deleted ones don't.</p>
        </div>
      ) : (
        <Skeleton height={72} />
      )}

      {summary && !summary.showAnnouncements && (
        <Alert variant="warning" title="Announcements are switched off">
          Your website doesn't show announcements right now. Turn on “Show announcements” in Company Settings to show them.
        </Alert>
      )}

      <ListToolbar
        noun="announcements"
        searchText={searchText}
        onSearchChange={setSearchText}
        status={query.status}
        onStatusChange={(status) => setQuery((q) => ({ ...q, page: 1, status }))}
      />

      <Table
        columns={columns}
        data={rows}
        keyField="_id"
        actions={actions}
        ActionButton={Button}
        loading={isListLoading}
        striped={false}
        onRowDrop={canUpdate && !isBusy ? (dragged, target) => moveTo(dragged, target.precedence) : undefined}
        dragHandleLabel="Drag to change the order"
        emptyComponent={
          <EmptyState
            size="sm"
            title={isFiltered ? 'No announcements match' : 'No announcements yet'}
            description={
              isFiltered
                ? 'Try another search or filter.'
                : 'Create one to tell your visitors about offers, news or changes. The first one becomes the default.'
            }
          />
        }
      />

      {pagination && pagination.totalPages > 1 && (
        <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
      )}

      {form && summary && (
        <AnnouncementFormModal announcement={form.announcement} summary={summary} onClose={() => setForm(null)} onSaved={handleSaved} />
      )}
      {deletingDefault && (
        <ChooseNewDefaultDialog
          item={deletingDefault}
          noun="announcement"
          lookup={announcementApi.lookup}
          remove={announcementApi.remove}
          onCancel={() => setDeletingDefault(null)}
          onDeleted={() => {
            setDeletingDefault(null);
            toast.success('Announcement deleted and the default changed');
            refresh();
          }}
        />
      )}
      {confirmDialog}
    </div>
  );
};

export default AnnouncementsPage;
