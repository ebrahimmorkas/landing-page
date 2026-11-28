import React from 'react';
import Modal from '../Modal';
import Button from '../Buttons';
import { cx } from '../shared/styleProps';

/**
 * A confirmation dialog built on Modal: a message, optional extra content
 * (e.g. a field the user must fill in first) and Cancel / Confirm buttons.
 * Use it for anything that needs an "are you sure?" step.
 *
 * @param {Object} props - Component properties
 * @param {boolean} props.isOpen - Whether the dialog is visible (controlled)
 * @param {Function} props.onConfirm - Called when the confirm button is clicked
 * @param {Function} props.onCancel - Called on Cancel, the (x), Esc or an overlay click
 * @param {string} props.title - Dialog title
 * @param {React.ReactNode} props.message - Main text
 * @param {React.ReactNode} props.children - Extra content below the message (fields, lists...)
 * @param {string} props.confirmLabel - Confirm button text
 * @param {string} props.cancelLabel - Cancel button text
 * @param {string} props.variant - Confirm button / accent style (primary, danger, warning, success)
 * @param {boolean} props.loading - Shows a spinner on Confirm and blocks closing while true
 * @param {boolean} props.confirmDisabled - Disable Confirm (e.g. until a required choice is made)
 * @param {string} props.size - Modal size (sm, md, lg, xl)
 * @param {string} props.className - Additional CSS classes for the dialog panel
 * @param {string} props.messageClassName - Additional CSS classes for the message
 */
const ConfirmDialog = ({
  isOpen = false,
  onConfirm,
  onCancel,
  title = 'Are you sure?',
  message = '',
  children = null,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
  confirmDisabled = false,
  size = 'md',
  className = '',
  messageClassName = '',
}) => {
  const handleCancel = () => {
    if (!loading) onCancel?.();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCancel}
      title={title}
      size={size}
      className={className}
      closeOnOverlayClick={!loading}
      closeOnEsc={!loading}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={handleCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={() => onConfirm?.()} loading={loading} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {message && <div className={cx('text-sm text-gray-700', messageClassName)}>{message}</div>}
      {children && <div className={message ? 'mt-4' : ''}>{children}</div>}
    </Modal>
  );
};

export default ConfirmDialog;
