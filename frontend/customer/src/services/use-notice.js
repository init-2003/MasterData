import { useCallback, useEffect, useState } from 'react';
import { leaveMs } from '../utils/motion.js';

const noticeMs = 4000;

// A short message for the toast. `tone` is 'success', or 'error' when the thing asked for did not
// happen. Saying the same thing again restarts its time.
export function useNotice() {
  const [notice, setNotice] = useState({ text: '', tone: 'success', leaving: false, id: 0 });
  const announce = useCallback((text, tone = 'success') => setNotice((current) => ({ text, tone, leaving: false, id: current.id + 1 })), []);

  useEffect(() => {
    if (!notice.text) return undefined;
    // It starts to leave just before its time is up.
    const leave = setTimeout(() => setNotice((current) => ({ ...current, leaving: true })), noticeMs - leaveMs);
    const clear = setTimeout(() => setNotice((current) => ({ ...current, text: '' })), noticeMs);
    return () => {
      clearTimeout(leave);
      clearTimeout(clear);
    };
  }, [notice.id, notice.text]);

  return { notice, announce };
}
