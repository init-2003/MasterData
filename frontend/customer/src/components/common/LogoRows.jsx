import React from 'react';

// Rows of the logo along the foot of a page, edge to edge: one row solid white, the next only its outline, and each
// row half a step along from the one above. The shapes are those of shared/assets/sptc-wordmark.svg. The outline is
// drawn with a wide white stroke and a narrower one in the colour of the page over it, so the page must be that colour.
export function LogoRows({ ground = '#eef0f0', className }) {
  return <svg className={className} aria-hidden="true" focusable="false">
    <defs>
      <g id="logo-rows-mark">
        <path d="M34 63C53 59 61 46 60 33 59 22 53 8 65 4 50 6 44 14 44 28c0 15 1 28-10 35Z" />
        <path d="M28 11c-10 12-6 19 2 27 7 7 11 13 7 22 11-12 5-22-4-31-7-7-9-13-5-18Z" />
        <path d="M14 34c-2 8 2 13 10 17 7 3 11 6 12 12 1-9-3-14-11-18-6-3-11-6-11-11Z" />
        <path d="M11 53c2 5 7 4 13 4 5 0 9 2 11 6-5-3-9-3-15-3-5 0-8-2-9-7Z" />
      </g>
      <g id="logo-rows-letters" transform="translate(0 -5)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M106 27H88a6 6 0 0 0 0 12h13a6 6 0 0 1 0 12H82" />
        <path d="M120 61V39a12 12 0 0 1 12-12h5a12 12 0 0 1 0 24h-5c-5 0-9-2-12-6" />
        <path d="M161 17v22a12 12 0 0 0 12 12h5M161 27h16" />
        <path d="M215 27h-12a12 12 0 0 0 0 24h12" />
      </g>
      <symbol id="logo-rows-solid" viewBox="-9 -5 246 78">
        <use href="#logo-rows-mark" fill="#fff" />
        <use href="#logo-rows-letters" fill="none" stroke="#fff" strokeWidth="6.4" />
      </symbol>
      <symbol id="logo-rows-outline" viewBox="-9 -5 246 78">
        <use href="#logo-rows-mark" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
        <use href="#logo-rows-letters" fill="none" stroke="#fff" strokeWidth="9" />
        <use href="#logo-rows-letters" fill="none" stroke={ground} strokeWidth="5.4" />
      </symbol>
      <pattern id="logo-rows" width="250" height="156" patternUnits="userSpaceOnUse">
        <use href="#logo-rows-solid" x="0" y="4" width="221" height="70" />
        <use href="#logo-rows-outline" x="125" y="82" width="221" height="70" />
        <use href="#logo-rows-outline" x="-125" y="82" width="221" height="70" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#logo-rows)" />
  </svg>;
}
