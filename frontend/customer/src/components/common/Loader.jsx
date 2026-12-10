import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { prefersReducedMotion } from '../../utils/motion.js';

// One round: the arc spins twice, settles into a smile, then the eyes pop in and blink.
const roundMs = 2400;
const spinShare = 0.62;
const smile = { start: 25, length: 130 };
const colors = ['#22e6d6', '#2fd9a8', '#a8e22c'];
const eyeX = [37, 63];

const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// A small overshoot, so the eyes pop in.
const pop = (t) => (t <= 0 ? 0 : 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2);

// Where the arc and the eyes are at a point of the round, from 0 to 1. The end of a round
// looks like the start of the next one.
export function loaderFrame(t) {
  if (t < spinShare) {
    const spin = t / spinShare;
    return {
      start: smile.start + 720 * ease(spin),
      length: smile.length + 140 * Math.sin(Math.PI * spin) ** 2,
      eyes: 1 - clamp(spin / 0.14),
      blink: 1,
    };
  }
  const hold = (t - spinShare) / (1 - spinShare);
  const blinking = hold > 0.62 && hold < 0.76;
  return { ...smile, eyes: pop(clamp(hold / 0.3)), blink: blinking ? 1 - Math.sin((Math.PI * (hold - 0.62)) / 0.14) * 0.85 : 1 };
}

const eyeScale = (frame) => `scale(${frame.eyes}, ${frame.eyes * frame.blink})`;
const dashes = (frame) => `${frame.length} ${360 - frame.length}`;
const turn = (frame) => `rotate(${frame.start % 360} 50 50)`;

// The shop's loading picture. `small` leaves out the glass tile, and `silent` is for a place
// that already says it is loading. It appears only after a short wait (see loader.css), so a
// quick load shows nothing, and it never holds back what has arrived. `instant` is for a loading screen that
// follows another one, so the picture does not vanish and fade in again between them.
export function Loader({ small = false, silent = false, instant = false }) {
  const { t } = useTranslation();
  const gradient = `loader-${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  const arcRef = useRef(null);
  const eyesRef = useRef([]);
  // The first picture is the start of the spin.
  const first = loaderFrame(0);

  useEffect(() => {
    // People who ask for less motion see the smile, standing still.
    if (prefersReducedMotion()) return undefined;
    const began = performance.now();
    // Held here, as React empties the refs before it stops this effect, and a last frame may fall between.
    const arc = arcRef.current;
    const eyes = [...eyesRef.current];
    let request = 0;
    const draw = (now) => {
      const frame = loaderFrame((Math.max(0, now - began) % roundMs) / roundMs);
      arc.setAttribute('stroke-dasharray', dashes(frame));
      arc.setAttribute('transform', turn(frame));
      for (const eye of eyes) eye.style.transform = eyeScale(frame);
      request = requestAnimationFrame(draw);
    };
    request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, []);

  return <span className={['loader', small && 'is-small', instant && 'is-instant'].filter(Boolean).join(' ')} role={silent ? undefined : 'status'}>
    <span className="loader-tile" aria-hidden="true">
      <svg className="loader-face" viewBox="0 0 100 100" focusable="false">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="100" y2="60" gradientUnits="userSpaceOnUse">
            {colors.map((color, index) => <stop key={color} offset={index / 2} stopColor={color} />)}
          </linearGradient>
        </defs>
        {/* pathLength makes one unit of the dash one degree. */}
        <circle ref={arcRef} className="loader-arc" cx="50" cy="50" r="30" pathLength="360" stroke={`url(#${gradient})`}
          strokeDasharray={dashes(first)} transform={turn(first)} />
        {eyeX.map((x, index) => <circle key={x} ref={(node) => { eyesRef.current[index] = node; }} className="loader-eye"
          cx={x} cy="37" r="7" fill={colors[index]} />)}
      </svg>
    </span>
    {!silent && <span className="sr-only">{t('common.loading')}</span>}
  </span>;
}
