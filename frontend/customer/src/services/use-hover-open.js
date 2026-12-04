import { useEffect, useRef } from 'react';

// The menu that is open now. Only one is open at a time: one opening closes the one before it, even a pressed one.
let openNow = null;

// Opens a drop-down menu when a mouse points at it, and closes it a moment after the pointer leaves the button and
// its panel (the moment lets the pointer cross from one to the other). Pressing the button then keeps it open until a
// press outside or Escape (see useDismiss). Touch and keyboard use the button as before. `onOpen` runs each time the
// menu opens. Put `pointAt` and `pointAway` on the element that holds both, and `press` on the button.
export function useHoverOpen(open, setOpen, onOpen) {
  const timer = useRef(0);
  const hoverOpened = useRef(false);
  const pinned = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) {
      hoverOpened.current = false;
      pinned.current = false;
      return undefined;
    }
    if (openNow && openNow !== setOpen) openNow(false);
    openNow = setOpen;
    return () => { if (openNow === setOpen) openNow = null; };
  }, [open, setOpen]);

  const pointAt = (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(timer.current);
    if (open) return;
    onOpen?.();
    hoverOpened.current = true;
    setOpen(true);
  };
  const pointAway = (event) => {
    if (event.pointerType !== 'mouse' || pinned.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 200);
  };
  const press = () => {
    // Pressing what the pointer opened keeps it open.
    if (open && hoverOpened.current) {
      hoverOpened.current = false;
      pinned.current = true;
      return;
    }
    if (!open) onOpen?.();
    pinned.current = !open;
    setOpen(!open);
  };
  return { pointAt, pointAway, press };
}
