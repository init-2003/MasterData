import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// A horizontally scrolling list with previous and next buttons. It also scrolls by touch and,
// because the viewport is focusable, with the arrow keys.
export function Rail({ label, className = '', onFirstVisible, children }) {
  const id = useId();
  const viewportRef = useRef(null);
  const listRef = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const viewport = viewportRef.current;
    const update = () => {
      const previous = viewport.scrollLeft > 1;
      const next = viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1;
      setEdges((current) => (current.previous === previous && current.next === next ? current : { previous, next }));
      if (onFirstVisible) {
        // The first item whose middle is still inside the left edge.
        const list = listRef.current;
        const first = [...list.children].findIndex((child) => child.offsetLeft - list.offsetLeft + child.offsetWidth / 2 > viewport.scrollLeft);
        onFirstVisible(Math.max(0, first));
      }
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(listRef.current);
    viewport.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', update);
    };
    // Pass a stable function, such as a state setter: a new one on each render restarts the observer.
  }, [onFirstVisible]);

  const scroll = (direction) => {
    const viewport = viewportRef.current;
    viewport.scrollBy({ left: direction * viewport.clientWidth });
  };

  return <div className={`rail ${className}`}>
    <div id={id} className="rail-viewport" ref={viewportRef} tabIndex={0} role="region" aria-label={label}>
      <ul className="rail-list" ref={listRef}>{children}</ul>
    </div>
    <button type="button" className="rail-button rail-previous" aria-controls={id} aria-label={`เลื่อน${label}ย้อนกลับ`}
      hidden={!edges.previous} onClick={() => scroll(-1)}>
      <ChevronLeft aria-hidden="true" />
    </button>
    <button type="button" className="rail-button rail-next" aria-controls={id} aria-label={`เลื่อน${label}ถัดไป`}
      hidden={!edges.next} onClick={() => scroll(1)}>
      <ChevronRight aria-hidden="true" />
    </button>
  </div>;
}
