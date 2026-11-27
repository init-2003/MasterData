import { useCallback, useEffect, useState } from 'react';

const noticeMs = 4000;

// A short message under the header buttons. Saying the same thing again restarts its time.
export function useNotice() {
  const [notice, setNotice] = useState({ text: '', id: 0 });
  const announce = useCallback((text) => setNotice((current) => ({ text, id: current.id + 1 })), []);

  useEffect(() => {
    if (!notice.text) return undefined;
    const timer = setTimeout(() => setNotice((current) => ({ ...current, text: '' })), noticeMs);
    return () => clearTimeout(timer);
  }, [notice.id, notice.text]);

  return { notice: notice.text, announce };
}
