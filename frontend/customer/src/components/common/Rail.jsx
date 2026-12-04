import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// A horizontally scrolling list with previous and next buttons. It also scrolls by touch and,
// because the viewport is focusable, with the arrow keys.
// With `keepButtons` both buttons always show, and the one with nowhere to go is greyed out.
export function Rail({ label, className = '', keepButtons = false, paginate = false, renderCopies, children }) {
  const loop = Boolean(renderCopies);
  const { t } = useTranslation();
  const id = useId();
  const viewportRef = useRef(null);
  const listRef = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const pageOffsets = useRef([0]);
  const loopRange = useRef(null);
  const [pagination, setPagination] = useState({ total: 1, current: 0 });
  const canLoop = loop && (edges.previous || edges.next);
  const canCopy = loop && React.Children.count(children) > 2;

  useEffect(() => {
    const viewport = viewportRef.current;
    const list = listRef.current;
    const measurePages = () => {
      if (!paginate) return;
      const max = viewport.scrollWidth - viewport.clientWidth;
      const originals = Array.from(list.children).filter((item) => !item.hasAttribute('data-rail-copy'));
      const [first, second] = originals;
      const stride = second && second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      const offsets = [0];
      if (max > 1 && stride > 0) {
        const style = getComputedStyle(viewport);
        const gap = stride - first.getBoundingClientRect().width;
        const padding = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
        const cardsPerPage = Math.max(1, Math.floor((viewport.clientWidth - padding + gap + .5) / stride));
        const step = stride * cardsPerPage;
        const inset = Math.max(0, (Number.parseFloat(style.scrollPaddingLeft) || 0) - Number.parseFloat(style.paddingLeft));
        const copy = list.firstElementChild;
        if (loop && copy?.hasAttribute('data-rail-copy') && copy.getBoundingClientRect().width > 0) {
          const cycle = first.getBoundingClientRect().left - copy.getBoundingClientRect().left;
          const start = cycle - inset;
          const previousRange = loopRange.current;
          loopRange.current = { start, cycle };
          pageOffsets.current = Array.from({ length: Math.ceil(originals.length / cardsPerPage) }, (_, index) => start + index * step);
          if (previousRange?.start !== start) viewport.scrollTo({ left: start, behavior: 'instant' });
          return;
        }
        for (let left = step - inset; left < max - 1; left += step) {
          if (left > 1) offsets.push(left);
        }
        offsets.push(max);
      }
      if (loopRange.current) viewport.scrollTo({ left: 0, behavior: 'instant' });
      loopRange.current = null;
      pageOffsets.current = offsets;
    };
    const update = () => {
      const previous = viewport.scrollLeft > 1;
      const next = viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1;
      setEdges((current) => (current.previous === previous && current.next === next ? current : { previous, next }));
      if (paginate) {
        const offsets = pageOffsets.current;
        const cycle = loopRange.current?.cycle;
        const distance = (offset) => {
          const delta = Math.abs(offset - viewport.scrollLeft);
          if (!cycle) return delta;
          const fraction = delta % cycle;
          return Math.min(fraction, cycle - fraction);
        };
        const nearest = offsets.reduce((best, offset, index) => distance(offset) < distance(offsets[best]) ? index : best, 0);
        setPagination((current) => (current.total === offsets.length && current.current === nearest
          ? current : { total: offsets.length, current: nearest }));
      }
    };
    const refresh = () => { measurePages(); update(); };
    const recenter = () => {
      const range = loopRange.current;
      if (!range) return;
      const relative = viewport.scrollLeft - range.start;
      // Keep a full copy available in each direction. The pixels match at the jump.
      if (relative < -1 || relative >= range.cycle - 1) {
        const offset = relative >= range.cycle - 1 && relative < range.cycle
          ? 0 : ((relative % range.cycle) + range.cycle) % range.cycle;
        viewport.scrollTo({ left: range.start + offset, behavior: 'instant' });
      }
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(viewport);
    observer.observe(list);
    const items = paginate ? new MutationObserver(refresh) : null;
    items?.observe(list, { childList: true });
    viewport.addEventListener('scroll', update, { passive: true });
    viewport.addEventListener('scrollend', recenter);
    refresh();
    return () => {
      observer.disconnect();
      items?.disconnect();
      viewport.removeEventListener('scroll', update);
      viewport.removeEventListener('scrollend', recenter);
    };
  }, [loop, paginate]);

  const goTo = (page) => viewportRef.current.scrollTo({ left: pageOffsets.current[page] });

  const scroll = (direction) => {
    const viewport = viewportRef.current;
    if (paginate) {
      const offsets = pageOffsets.current;
      const cycle = loopRange.current?.cycle;
      if (cycle) {
        const referenceCycle = Math.floor((viewport.scrollLeft - offsets[0] + 1) / cycle);
        const candidates = [-1, 0, 1].flatMap((copy) => offsets.map((offset) => offset + (referenceCycle + copy) * cycle));
        const target = direction > 0
          ? candidates.find((offset) => offset > viewport.scrollLeft + 1)
          : candidates.findLast((offset) => offset < viewport.scrollLeft - 1);
        if (target !== undefined) viewport.scrollTo({ left: target });
        return;
      }
      const page = direction > 0
        ? offsets.findIndex((offset) => offset > viewport.scrollLeft + 1)
        : offsets.findLastIndex((offset) => offset < viewport.scrollLeft - 1);
      if (page !== -1) goTo(page);
      else if (canLoop) goTo(direction > 0 ? 0 : offsets.length - 1);
      return;
    }
    viewport.scrollBy({ left: direction * viewport.clientWidth });
  };

  // Which sides have a button. The styles use it to fade the words out beside a button.
  const showPrevious = keepButtons || canLoop || edges.previous;
  const showNext = keepButtons || canLoop || edges.next;

  return <div className={`rail ${className}`} data-previous={showPrevious || undefined} data-next={showNext || undefined}>
    <div id={id} className="rail-viewport" ref={viewportRef} tabIndex={0} role="region" aria-label={label}>
      <ul className="rail-list" ref={listRef}>
        {canCopy && renderCopies('before')}
        {children}
        {canCopy && renderCopies('after')}
      </ul>
    </div>
    <button type="button" className="rail-button rail-previous" aria-controls={id} aria-label={t('rail.previous', { label })}
      hidden={!keepButtons && !canLoop && !edges.previous} disabled={keepButtons && !canLoop && !edges.previous} onClick={() => scroll(-1)}>
      <ChevronLeft aria-hidden="true" />
    </button>
    <button type="button" className="rail-button rail-next" aria-controls={id} aria-label={t('rail.next', { label })}
      hidden={!keepButtons && !canLoop && !edges.next} disabled={keepButtons && !canLoop && !edges.next} onClick={() => scroll(1)}>
      <ChevronRight aria-hidden="true" />
    </button>
    {paginate && pagination.total > 1 && <div className="rail-pagination" role="group" aria-label={t('rail.choose', { label })}>
      {Array.from({ length: pagination.total }, (_, index) => <button key={index} type="button" aria-controls={id}
        aria-label={t('rail.set', { label, n: index + 1 })} aria-current={index === pagination.current ? 'true' : undefined}
        onClick={() => goTo(index)} />)}
    </div>}
  </div>;
}
