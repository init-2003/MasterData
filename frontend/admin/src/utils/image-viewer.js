// One full screen image viewer for the whole app. Any component can open it with a list of images.
let current = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

export const imageViewer = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  snapshot: () => current,
  // images: [{ src, alt, external }]. trigger gets focus back when the viewer closes.
  open(images, index = 0, trigger = null) {
    if (!images.length) return;
    current = { images, index: Math.min(Math.max(index, 0), images.length - 1), trigger };
    emit();
  },
  close() {
    const trigger = current?.trigger;
    current = null;
    emit();
    requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus(); });
  },
};
