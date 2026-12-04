import { useCallback, useEffect, useRef } from 'react';
import { leaveMs, prefersReducedMotion } from '../utils/motion.js';

// A modal dialog that opens as soon as it appears. `close` lets it fade out first (the
// `is-closing` class), and the dialog's own close event follows.
export function useFadingDialog() {
  const dialogRef = useRef(null);
  const timer = useRef(0);

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open || timer.current) return;
    if (prefersReducedMotion()) {
      dialog.close();
      return;
    }
    dialog.classList.add('is-closing');
    timer.current = setTimeout(() => dialog.close(), leaveMs);
  }, []);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
    return () => {
      clearTimeout(timer.current);
      timer.current = 0;
    };
  }, []);

  return { dialogRef, close };
}
