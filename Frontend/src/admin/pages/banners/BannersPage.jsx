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
import { BANNER_MEDIA_TYPES, bannerApi } from './bannerApi';
import BannerFormModal from './BannerFormModal';

const PAGE_SIZE = 10;
const NOUN = ['banner', 'banners'];
const VIDEO_BLOCKED_HINT = 'Video banners are not included in your plan any more, so this banner is hidden and can only be deleted.';

/** Small preview of the banner's image or video. */
const MediaThumb = ({ banner }) => {
  const url = banner.media?.url;
  const box = 'h-12 w-20 shrink-0 overflow-hidden rounded bg-gray-100';
  if (!url) return <div className={box} />;
  if (banner.mediaType === BANNER_MEDIA_TYPES.VIDEO) {
    return (
      <div className={`${box} relative`}>
        <video src={url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 px-1 text-[10px] text-white">▶ Video</span>
      </div>
    );
  }
  return (
    <div className={box}>
      <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
    </div>
  );
};

const BannersPage = () => {
  const { can } = useAuth();
  const [confirm, confirmDialog] = useConfirm();
  const canCreate = can(MODULE_CODES.BANNERS, ACTIONS.CREATE);
  const canUpdate = can(MODULE_CODES.BANNERS, ACTIONS.UPDATE);
  const canDelete = can(MODULE_CODES.BANNERS, ACTIONS.DELETE);

  const {
    summary, rows, pagination, isListLoading, query, setQuery, searchText, setSearchText,
    refresh, busyId, setBusyId, runRowAction, showError, toast,
  } = useOrderedListPage({ api: bannerApi, listKey: 'banners', pageSize: PAGE_SIZE });
  const [form, setForm] = useState(null); // null | { banner: null } (new) | { banner } (edit)
  const [deletingDefault, setDeletingDefault] = useState(null);
  const isBusy = busyId !== null;

  // Video banners hidden because the plan has no videos (all of them, while video is off).
  const blockedCount = summary && !summary.isVideoAllowed ? summary.videoCount : 0;

  const toggleVisibility = async (row) => {
    const hide = row.status === STATUS.ACTIVE;
    if (hide && summary?.activeCount === 1 && !(await confirm(hideLastConfirm(NOUN)))) return;
    await runRowAction(
      row._id,
      () => bannerApi.changeStatus(row._id, hide ? STATUS.INACTIVE : STATUS.ACTIVE),
      hide ? 'Banner hidden' : 'Banner visible',
    );
  };

  const makeDefault = async (row) => {
    if (!(await confirm(makeDefaultConfirm(row, summary?.defaultBanner, NOUN)))) return;
    await runRowAction(row._id, () => bannerApi.makeDefault(row._id), 'Default banner changed');
  };

  const deleteBanner = async (row) => {
    // Banners that could become the default instead (blocked videos can't).
    const blockedOthers = blockedCount - (row.isVideoBlocked ? 1 : 0);
    const candidates = (summary?.usedCount ?? 1) - 1 - blockedOthers;
    if (row.isDefault && candidates > 0) {
      setDeletingDefault(row);
      return;
    }
    const isLastVisible = row.status === STATUS.ACTIVE && !row.isVideoBlocked && summary?.activeCount === 1;
    if (!(await confirm(deleteConfirm(row, { isOnly: summary?.usedCount === 1, isLastVisible }, NOUN)))) return;
    await runRowAction(row._id, () => bannerApi.remove(row._id), 'Banner deleted');
  };

  const moveTo = (row, precedence) => runRowAction(row._id, () => bannerApi.changePrecedence(row._id, precedence), 'Order updated');

  const openEdit = async (row) => {
    setBusyId(row._id);
    try {
      setForm({ banner: await bannerApi.get(row._id) });
    } catch (err) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaved = (saved, isNew) => {
    setForm(null);
    toast.success(isNew ? 'Banner created' : 'Banner saved');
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
          canMove={canUpdate && !row.isVideoBlocked}
          disabled={isBusy}
          onMove={(precedence) => moveTo(row, precedence)}
        />
      ),
    },
    { key: 'media', label: 'Media', width: '100px', render: (row) => <MediaThumb banner={row} /> },
    { key: 'title', label: 'Title', render: (row) => <TitleCell item={row} /> },
    ...scheduleColumns,
    {
      key: 'state',
      label: 'On website',
      render: (row) => (
        <DisplayStateBadge item={row} isBlocked={row.isVideoBlocked} blockedLabel="Hidden · video not in plan" />
      ),
    },
    {
      key: 'status',
      label: 'Visible',
      render: (row) => {
        const toggle = (
          <Switch
            size="sm"
            checked={row.status === STATUS.ACTIVE && !row.isVideoBlocked}
            disabled={!canUpdate || isBusy || row.isVideoBlocked}
            onChange={() => toggleVisibility(row)}
            aria-label={row.status === STATUS.ACTIVE ? `Hide "${row.title}"` : `Show "${row.title}"`}
          />
        );
        return row.isVideoBlocked ? <Tooltip content={VIDEO_BLOCKED_HINT}>{toggle}</Tooltip> : toggle;
      },
    },
  ];

  const actions = [
    ...(canUpdate
      ? [
          { label: 'Edit', onClick: openEdit, show: (row) => !row.isVideoBlocked, disabled: () => isBusy },
          {
            label: 'Make default',
            onClick: makeDefault,
            show: (row) => !row.isDefault && !row.isVideoBlocked,
            disabled: () => isBusy,
          },
        ]
      : []),
    ...(canDelete ? [{ label: 'Delete', variant: 'danger', onClick: deleteBanner, disabled: () => isBusy }] : []),
  ];

  const isFiltered = !!(query.status || query.search);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Banners</h1>
          <p className="text-sm text-gray-600">Images and videos shown on your website, in order of precedence (1 first).</p>
        </div>
        {canCreate && (
          <Tooltip content="You have used every banner in your plan. Delete one to add another." disabled={!isLimitReached}>
            <Button onClick={() => setForm({ banner: null })} disabled={!summary || isLimitReached}>
              + New banner
            </Button>
          </Tooltip>
        )}
      </div>

      {summary ? (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          <UsageBar used={used} allowed={allowed} noun="banners" />
          {summary.isVideoAllowed && <UsageBar used={summary.videoCount} allowed={summary.videosAllowed} noun="video banners" />}
          <p className="text-xs text-gray-500">Visible and hidden banners count towards your plan; deleted ones don't.</p>
        </div>
      ) : (
        <Skeleton height={72} />
      )}

      {summary && !summary.showBanners && (
        <Alert variant="warning" title="Banners are switched off">
          Your website doesn't show banners right now. Turn on “Show banners” in Company Settings to show them.
        </Alert>
      )}
      {blockedCount > 0 && (
        <Alert variant="info" title="Video banners are not in your plan">
          {blockedCount === 1 ? 'Your video banner is' : `Your ${blockedCount} video banners are`} hidden on the website. You can
          only delete {blockedCount === 1 ? 'it' : 'them'}.
        </Alert>
      )}

      <ListToolbar
        noun="banners"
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
        canDragRow={(row) => !row.isVideoBlocked}
        dragHandleLabel="Drag to change the order"
        emptyComponent={
          <EmptyState
            size="sm"
            title={isFiltered ? 'No banners match' : 'No banners yet'}
            description={
              isFiltered
                ? 'Try another search or filter.'
                : 'Add an image or video to show at the top of your website. The first one becomes the default.'
            }
          />
        }
      />

      {pagination && pagination.totalPages > 1 && (
        <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
      )}

      {form && summary && <BannerFormModal banner={form.banner} summary={summary} onClose={() => setForm(null)} onSaved={handleSaved} />}
      {deletingDefault && (
        <ChooseNewDefaultDialog
          item={deletingDefault}
          noun="banner"
          lookup={bannerApi.lookup}
          remove={bannerApi.remove}
          onCancel={() => setDeletingDefault(null)}
          onDeleted={() => {
            setDeletingDefault(null);
            toast.success('Banner deleted and the default changed');
            refresh();
          }}
        />
      )}
      {confirmDialog}
    </div>
  );
};

export default BannersPage;
