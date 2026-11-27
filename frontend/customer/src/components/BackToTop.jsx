import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > 600);
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
  }, []);

  if (!visible) return null;
  return <button type="button" className="back-to-top" onClick={() => {
    document.querySelector('.store-brand')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }}>
    <ArrowUp aria-hidden="true" />กลับขึ้นบน
  </button>;
}
