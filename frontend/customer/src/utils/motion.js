// How long a removed cart line and a closing toast take to leave. Matches --motion-base in motion.css.
export const leaveMs = 220;

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
