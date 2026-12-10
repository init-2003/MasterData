import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { carouselIntervalMs } from '../../utils/storefront.js';
import { prefersReducedMotion } from '../../utils/motion.js';
import { FadeImage } from '../common/FadeImage.jsx';
import { ImageLink } from '../common/ImageLink.jsx';

// The shape of each slide seen so far. Coming back to the home page, the frame is the right height at once, so the
// page does not shrink under a scroll position that was restored a moment earlier.
const seenRatios = new Map();

export function CarouselSection({ slides, onImageError }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  // People who ask for less motion start with the slides stopped; they can still press play.
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [held, setHeld] = useState({ pointer: false, focus: false });
  const touchStart = useRef(null);
  // How long the current slide has been shown while running, so a hold does not start it over.
  const elapsed = useRef(0);
  // True while the tab is out of sight; the slides wait there.
  const [away, setAway] = useState(false);
  // Which way the pictures slide: 'next' comes in from the right, 'prev' from the left.
  const [direction, setDirection] = useState(null);
  // The frame takes the shape of the first image that loads, so no blank bars show around it
  // and the page does not jump when the slide changes.
  const [ratio, setRatio] = useState(() => seenRatios.get(slides[0]?.imageUrl) ?? null);
  const count = slides.length;
  const active = Math.min(index, Math.max(0, count - 1));
  const running = playing && !held.pointer && !held.focus && !away && count > 1;

  useEffect(() => {
    const look = () => setAway(document.hidden);
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  // A new slide starts its time from nothing. This stands before the timer, which reads it.
  useEffect(() => { elapsed.current = 0; }, [active]);

  // The timer counts only what is left after a pause.
  useEffect(() => {
    if (!running) return undefined;
    const started = Date.now();
    const timer = setTimeout(() => {
      setDirection('next');
      setIndex((active + 1) % count);
    }, Math.max(0, carouselIntervalMs - elapsed.current));
    return () => {
      clearTimeout(timer);
      elapsed.current += Date.now() - started;
    };
  }, [running, active, count]);

  if (!count) return null;
  // The direction follows the button pressed, so going round from the last slide still moves forward.
  const go = (to, way) => {
    setDirection(way);
    setIndex((to + count) % count);
  };
  const prev = () => go(active - 1, 'prev');
  const next = () => go(active + 1, 'next');
  const hasPreviews = count > 1;
  const offsets = hasPreviews ? [-1, 0, 1] : [0];

  return <section className="store-section carousel-section"
      aria-label={t('carousel.label')} aria-roledescription="carousel"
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
    <div className="carousel-stage">
      <div className="store-carousel" style={ratio ? { aspectRatio: ratio } : undefined}>
        <div key={active} className="carousel-track" data-direction={hasPreviews ? direction : undefined}
          onAnimationEnd={(event) => { if (event.currentTarget === event.target) setDirection(null); }}>
          {offsets.map((offset) => {
            const slide = slides[(active + offset + count) % count];
            if (offset !== 0) return <FadeImage key={offset} className="carousel-cell carousel-peek" data-offset={offset}
              style={{ '--carousel-offset': offset }} src={slide.imageUrl} alt="" aria-hidden="true"
              referrerPolicy="no-referrer" draggable={false} />;
            return <div key={offset} className="carousel-cell carousel-current">
              <ImageLink href={slide.linkUrl} className="carousel-link">
                <FadeImage src={slide.imageUrl} alt={slide.title || t('carousel.slide')}
                  referrerPolicy="no-referrer" draggable={false} fetchPriority={active === 0 ? 'high' : undefined}
                  onLoad={(event) => {
                    const { naturalWidth, naturalHeight } = event.currentTarget;
                    if (!naturalWidth || !naturalHeight) return;
                    const shape = Math.min(5, Math.max(1.2, naturalWidth / naturalHeight));
                    seenRatios.set(slide.imageUrl, shape);
                    if (!ratio) setRatio(shape);
                  }}
                  onError={() => onImageError?.(slide.imageUrl)}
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
            </div>;
          })}
        </div>
      </div>
      {hasPreviews && <>
        <button type="button" className="carousel-nav carousel-prev" onClick={prev} aria-label={t('carousel.previous')}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <button type="button" className="carousel-nav carousel-next" onClick={next} aria-label={t('carousel.next')}>
          <ChevronRight aria-hidden="true" />
        </button>
        <button type="button" className="carousel-play" onClick={() => setPlaying((value) => !value)}
          aria-label={playing ? t('carousel.pause') : t('carousel.play')}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
      </>}
    </div>
    {hasPreviews && <div className="carousel-dots" role="group" aria-label={t('carousel.choose')}>
      {slides.map((slide, idx) => (
        <button key={slide.id} type="button" aria-current={idx === active ? 'true' : undefined}
          aria-label={t('carousel.slideN', { n: idx + 1, title: slide.title || '' })}
          onClick={() => {
            if (idx === active) return;
            const step = idx - active;
            go(idx, step === 1 ? 'next' : step === -1 ? 'prev' : null);
          }} />
      ))}
    </div>}
  </section>;
}
