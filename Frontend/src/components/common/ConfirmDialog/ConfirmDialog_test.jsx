import React, { useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import Button from '../Buttons';

/**
 * Interactive testing component for ConfirmDialog (/?preview=components)
 */
const ConfirmDialogTest = () => {
  const [open, setOpen] = useState(null);
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState('Open a dialog below.');

  const confirmAsync = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setOpen(null);
      setLog('Deleted (after a 1s fake request).');
    }, 1000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen('simple')}>Simple confirm</Button>
        <Button variant="danger" onClick={() => setOpen('danger')}>Danger + loading</Button>
      </div>
      <p className="text-sm text-gray-600">{log}</p>

      <ConfirmDialog
        isOpen={open === 'simple'}
        title="Shift existing items?"
        message="Item #3 will move to #4, and every item after it moves down by one."
        confirmLabel="Yes, continue"
        onConfirm={() => {
          setOpen(null);
          setLog('Confirmed.');
        }}
        onCancel={() => {
          setOpen(null);
          setLog('Cancelled.');
        }}
      />
      <ConfirmDialog
        isOpen={open === 'danger'}
        variant="danger"
        title="Delete this item?"
        message="This cannot be undone."
        confirmLabel="Delete"
        loading={loading}
        onConfirm={confirmAsync}
        onCancel={() => setOpen(null)}
      />
    </div>
  );
};

export default ConfirmDialogTest;
