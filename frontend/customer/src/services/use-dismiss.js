import { useEffect } from 'react';

// Closes a drop-down menu on a press or focus outside it, on Escape (focus goes back to its
// button), and when the browser goes back or forward. `setOpen` must be a state setter.
export function useDismiss(open, setOpen, rootRef, buttonRef) {
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const outside = (event) => { if (!rootRef.current?.contains(event.target)) close(); };
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      close();
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('popstate', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('popstate', close);
    };
  }, [open, setOpen, rootRef, buttonRef]);
}
