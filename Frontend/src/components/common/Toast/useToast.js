import { useContext, useMemo } from 'react';
import { ToastContext } from './ToastContext';

// Plain (non-hook) factory so attaching shorthand methods to the callable
// isn't seen as mutating a value inside the hook body itself.
function buildToastApi(addToast, removeToast) {
  const toast = (message, options = {}) => addToast({ message, ...options });
  toast.success = (message, options = {}) => addToast({ message, variant: 'success', ...options });
  toast.error = (message, options = {}) => addToast({ message, variant: 'error', ...options });
  toast.warning = (message, options = {}) => addToast({ message, variant: 'warning', ...options });
  toast.info = (message, options = {}) => addToast({ message, variant: 'info', ...options });
  toast.dismiss = removeToast;
  return toast;
}

/**
 * Hook to trigger toast notifications from anywhere below a ToastProvider.
 *
 * Usage:
 *   const toast = useToast();
 *   toast('Saved!');
 *   toast.success('Saved!');
 *   toast.error('Something went wrong', { title: 'Error', duration: 0 });
 *   toast.dismiss(id);
 */
export const useToast = () => {
  const ctx = useContext(ToastContext);

  // Same object on every render (addToast/removeToast are stable), so `toast`
  // is safe in effect dependency lists.
  const toast = useMemo(() => (ctx ? buildToastApi(ctx.addToast, ctx.removeToast) : null), [ctx]);

  if (!toast) {
    throw new Error('useToast must be used within a <ToastProvider>');
  }

  return toast;
};

export default useToast;
