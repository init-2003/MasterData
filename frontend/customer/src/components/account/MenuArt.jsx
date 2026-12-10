import React from 'react';

// Small drawings for the account menu, in the style of the drawing of the empty orders page (EmptyOrders):
// yellow and teal shapes.
function Art({ children }) {
  return <svg className="menu-art" viewBox="7 12 62 62" width="64" height="64" aria-hidden="true" focusable="false">
    {children}
  </svg>;
}

export function ProfileArt() {
  return <Art>
    <rect x="17" y="27" width="46" height="36" rx="5" fill="#f2c879" />
    <rect x="20" y="30" width="40" height="30" rx="3" fill="#fff" />
    <rect x="34" y="20" width="12" height="10" rx="3" fill="#7fb5ab" />
    <rect x="38" y="23" width="4" height="3" rx="1.5" fill="#fff" />
    <circle cx="32" cy="41" r="5" fill="#7fb5ab" />
    <path d="M23 56c0-5 4-8 9-8s9 3 9 8z" fill="#7fb5ab" />
    <g fill="#cfd8dc">
      <rect x="43" y="38" width="14" height="3" rx="1.5" />
      <rect x="43" y="44" width="10" height="3" rx="1.5" />
      <rect x="43" y="50" width="14" height="3" rx="1.5" />
    </g>
  </Art>;
}

export function AddressArt() {
  return <Art>
    <ellipse cx="40" cy="62" rx="16" ry="4" fill="#f2c879" />
    <path d="M40 17c-10 0-17 7-17 16 0 12 17 29 17 29s17-17 17-29c0-9-7-16-17-16z" fill="#7fb5ab" />
    <circle cx="40" cy="33" r="7" fill="#fff" />
    <path d="M23 33c0-9 7-16 17-16" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
  </Art>;
}

export function OrdersArt() {
  return <Art>
    <g fill="#cfd8dc">
      <rect x="8" y="38" width="9" height="3" rx="1.5" />
      <rect x="11" y="45" width="8" height="3" rx="1.5" />
    </g>
    <rect x="19" y="30" width="30" height="26" rx="3" fill="#f2c879" />
    <rect x="22" y="33" width="24" height="20" rx="2" fill="#fff" />
    <g fill="#cfd8dc">
      <rect x="25" y="38" width="16" height="3" rx="1.5" />
      <rect x="25" y="44" width="11" height="3" rx="1.5" />
    </g>
    <path d="M49 38h8l8 8v10H49z" fill="#7fb5ab" />
    <path d="M53 41h3.5l4.5 5h-8z" fill="#fff" />
    <circle cx="30" cy="58" r="5.5" fill="#4b5563" />
    <circle cx="30" cy="58" r="2" fill="#fff" />
    <circle cx="57" cy="58" r="5.5" fill="#4b5563" />
    <circle cx="57" cy="58" r="2" fill="#fff" />
  </Art>;
}
