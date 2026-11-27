import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { carouselIntervalMs } from '../config/storefront.js';
import { ImageLink } from './ImageLink.jsx';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.(reducedMotionQuery).matches);
}

export function CarouselSection({ slides, onImageError }) {
  const [index, setIndex] = useState(0);
  // People who ask for less motion start with the slides stopped; they can still press play.
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [held, setHeld] = useState({ pointer: false, focus: false });
  const touchStart = useRef(null);
  // The frame takes the shape of the first image that loads, so no blank bars show around it
  // and the page does not jump when the slide changes.
  const [ratio, setRatio] = useState(null);
  const count = slides.length;
  const active = Math.min(index, Math.max(0, count - 1));
  const running = playing && !held.pointer && !held.focus && count > 1;

  useEffect(() => {
    if (!running) return undefined;
    // An interval keeps ticking while the tab is hidden; `active` restarts it after a manual change.
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((active + 1) % count);
    }, carouselIntervalMs);
    return () => clearInterval(timer);
  }, [running, active, count]);

  if (!count) return null;
  const current = slides[active];
  const prev = () => setIndex((active - 1 + count) % count);
  const next = () => setIndex((active + 1) % count);

  return <section className="store-section" aria-label="ภาพสไลด์แนะนำ" aria-roledescription="carousel">
    <div className="store-carousel" style={ratio ? { aspectRatio: ratio } : undefined}
      onMouseEnter={() => setHeld((value) => ({ ...value, pointer: true }))}
      onMouseLeave={() => setHeld((value) => ({ ...value, pointer: false }))}
      onFocus={(event) => {
        // Focus on the other controls holds the slide; the play button must keep working while focused.
        const focus = !event.target.classList.contains('carousel-play');
        setHeld((value) => ({ ...value, focus }));
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld((value) => ({ ...value, focus: false }));
      }}>
      <ImageLink key={current.id} href={current.linkUrl} className="carousel-link">
      <img src={current.imageUrl} alt={current.title || 'ภาพสไลด์'}
        referrerPolicy="no-referrer" draggable={false}
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (!ratio && naturalWidth && naturalHeight) setRatio(Math.min(5, Math.max(1.2, naturalWidth / naturalHeight)));
        }}
        onError={() => onImageError?.(current.imageUrl)}
        onTouchStart={(event) => { touchStart.current = event.touches[0]; }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || count < 2) return;
          const end = event.changedTouches[0];
          const dx = end.clientX - start.clientX;
          const dy = end.clientY - start.clientY;
          if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
          if (dx < 0) next();
          else prev();
        }} />
      </ImageLink>
      {count > 1 && <>
        <button type="button" className="carousel-nav carousel-prev" onClick={prev} aria-label="สไลด์ก่อนหน้า">
          <ChevronLeft aria-hidden="true" />
        </button>
        <button type="button" className="carousel-nav carousel-next" onClick={next} aria-label="สไลด์ถัดไป">
          <ChevronRight aria-hidden="true" />
        </button>
        <button type="button" className="carousel-play" onClick={() => setPlaying((value) => !value)}
          aria-label={playing ? 'หยุดเลื่อนภาพอัตโนมัติ' : 'เลื่อนภาพอัตโนมัติ'}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <div className="carousel-dots" role="group" aria-label="เลือกสไลด์">
          {slides.map((slide, idx) => (
            <button key={slide.id} type="button" aria-current={idx === active ? 'true' : undefined}
              aria-label={`สไลด์ที่ ${idx + 1}: ${slide.title || ''}`}
              onClick={() => setIndex(idx)} />
          ))}
        </div>
      </>}
    </div>
  </section>;
}
