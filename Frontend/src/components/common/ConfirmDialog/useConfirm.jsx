import { useCallback, useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';

/**
 * Promise-based confirmations, so a flow can ask several questions in a row:
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm({ title: 'Delete?', message: '...', variant: 'danger' }))) return;
 *   ...
 *   return <>{page}{confirmDialog}</>;
 *
 * `confirm(options)` takes any ConfirmDialog props (title, message, children,
 * confirmLabel, variant...) and resolves true (confirmed) or false (cancelled).
 */
export const useConfirm = () => {
  const [options, setOptions] = useState(null);
  const resolveRef = useRef(null);

  const confirm = useCallback(
    (nextOptions) =>
      new Promise((resolve) => {
        // A question still open is answered "no" before the next one shows.
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        setOptions(nextOptions);
      }),
    [],
  );

  const answer = (result) => {
    resolveRef.current?.(result);
    resolveRef.current = null;
    setOptions(null);
  };

  const dialog = (
    <ConfirmDialog {...(options || {})} isOpen={!!options} onConfirm={() => answer(true)} onCancel={() => answer(false)} />
  );

  return [confirm, dialog];
};

export default useConfirm;
