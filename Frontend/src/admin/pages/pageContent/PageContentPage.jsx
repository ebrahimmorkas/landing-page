import { useCallback, useEffect, useState } from 'react';
import Table from '../../../components/common/tables';
import Button from '../../../components/common/Buttons';
import Badge from '../../../components/common/Badge';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import Skeleton from '../../../components/common/Skeleton';
import { useConfirm } from '../../../components/common/ConfirmDialog';
import { useToast } from '../../../components/common/Toast';
import { formatDateTime } from '../../../utils/dateTime';
import { useAuth } from '../../auth/useAuth';
import { ACTIONS, MODULE_CODES } from '../../constants';
import { pageContentApi } from './pageContentApi';
import PageContentFormModal from './PageContentFormModal';

/**
 * Page Content: every section of the vendor's website they fill in (the
 * layout - which sections exist and where - is set by the platform). A
 * section with no content is not shown on the website.
 */
const PageContentPage = () => {
  const { can } = useAuth();
  const toast = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const canUpdate = can(MODULE_CODES.PAGE_CONTENT, ACTIONS.UPDATE);
  const canDelete = can(MODULE_CODES.PAGE_CONTENT, ACTIONS.DELETE);
  const [list, setList] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    pageContentApi.list().then(
      (data) => {
        setList(data);
        setLoadError(false);
      },
      () => setLoadError(true),
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const removeContent = async (row) => {
    const ok = await confirm({
      title: 'Remove this content?',
      message: `"${row.nodeId}" will disappear from your website until you fill it in again. Its images are deleted.`,
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;
    setBusyId(row.nodeId);
    try {
      await pageContentApi.remove(row.nodeId);
      toast.success('Content removed');
      load();
    } catch (err) {
      if (err?.statusCode !== undefined && err.statusCode < 500 && err.statusCode !== 403) toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loadError) return <Alert variant="error">Page content could not be loaded. Reload the page to try again.</Alert>;

  const header = (
    <div>
      <h1 className="text-xl font-semibold text-gray-900">Page Content</h1>
      <p className="text-sm text-gray-600">The text, images and buttons of each section of your website. Empty sections are not shown.</p>
    </div>
  );

  if (!list) {
    return (
      <div className="space-y-5">
        {header}
        <Skeleton height={320} />
      </div>
    );
  }

  if (!list.hasLayout || list.nodes.length === 0) {
    return (
      <div className="space-y-5">
        {header}
        <EmptyState
          title={list.hasLayout ? 'Nothing to fill in' : 'Your website is being designed'}
          description={
            list.hasLayout
              ? 'Your website layout has no sections with your own content. Contact us if you need one.'
              : 'Once your website layout is ready, its sections appear here for you to fill in.'
          }
        />
      </div>
    );
  }

  const filled = list.nodes.filter((node) => node.hasContent).length;
  const isBusy = busyId !== null;
  const columns = [
    {
      key: 'nodeId',
      label: 'Section',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-medium text-gray-900">{row.nodeId}</span>
          <span className="text-xs text-gray-500">{row.component}</span>
        </div>
      ),
    },
    { key: 'pageTitle', label: 'Shown on' },
    {
      key: 'hasContent',
      label: 'Status',
      render: (row) =>
        row.hasContent ? (
          <Badge variant="green" dot>Filled in</Badge>
        ) : (
          <Badge variant="yellow" dot>Empty - not shown</Badge>
        ),
    },
    { key: 'updatedAt', label: 'Last saved', render: (row) => (row.updatedAt ? formatDateTime(row.updatedAt) : '-') },
  ];
  const open = (row) => setEditing(row);
  const actions = [
    ...(canUpdate
      ? [
          { label: 'Edit', onClick: open, show: (row) => row.hasContent, disabled: () => isBusy },
          { label: 'Fill in', onClick: open, show: (row) => !row.hasContent, disabled: () => isBusy },
        ]
      : [{ label: 'View', onClick: open, show: (row) => row.hasContent, disabled: () => isBusy }]),
    ...(canDelete
      ? [{ label: 'Remove', variant: 'danger', onClick: removeContent, show: (row) => row.hasContent, disabled: () => isBusy }]
      : []),
  ];

  return (
    <div className="space-y-5">
      {header}
      {filled < list.nodes.length && (
        <Alert variant="info">
          {filled} of {list.nodes.length} sections are filled in. Fill in the empty ones to show them on your website.
        </Alert>
      )}
      <Table columns={columns} data={list.nodes} keyField="nodeId" actions={actions} ActionButton={Button} striped={false} />
      {editing && (
        <PageContentFormModal
          node={editing}
          limits={list}
          canSave={canUpdate}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast.success('Content saved');
            load();
          }}
        />
      )}
      {confirmDialog}
    </div>
  );
};

export default PageContentPage;
