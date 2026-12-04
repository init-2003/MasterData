import React from 'react';

// What the order pages show when there is nothing to list: a drawing of a clipboard and a line saying so.
// `children` goes under the line, such as a link to the shop.
export function EmptyOrders({ title, children }) {
  return <div className="orders-empty">
    <svg viewBox="0 0 160 140" width="160" height="140" aria-hidden="true" focusable="false">
      <circle cx="38" cy="38" r="5" fill="#f5a04a" />
      <circle cx="118" cy="26" r="8" fill="#cfe9e4" />
      <circle cx="132" cy="50" r="3" fill="#f2c879" />
      <circle cx="80" cy="82" r="52" fill="#eceff1" />
      <rect x="52" y="30" width="58" height="76" rx="6" fill="#f2c879" />
      <rect x="58" y="40" width="46" height="62" rx="3" fill="#fff" />
      <rect x="71" y="22" width="20" height="16" rx="4" fill="#7fb5ab" />
      <rect x="77" y="27" width="8" height="4" rx="2" fill="#fff" />
      <g fill="#cfd8dc">
        <rect x="63" y="50" width="7" height="7" rx="1.5" />
        <rect x="74" y="51" width="26" height="3" rx="1.5" />
        <rect x="74" y="56" width="18" height="3" rx="1.5" />
        <rect x="63" y="64" width="7" height="7" rx="1.5" />
        <rect x="74" y="65" width="26" height="3" rx="1.5" />
        <rect x="74" y="70" width="18" height="3" rx="1.5" />
        <rect x="63" y="78" width="7" height="7" rx="1.5" />
        <rect x="74" y="79" width="26" height="3" rx="1.5" />
        <rect x="74" y="84" width="18" height="3" rx="1.5" />
      </g>
      <g transform="rotate(38 128 104)">
        <rect x="111" y="100" width="34" height="8" rx="2" fill="#7fb5ab" />
        <polygon points="111,100 101,104 111,108" fill="#f2c879" />
        <polygon points="104,102.6 101,104 104,105.4" fill="#4b5563" />
      </g>
    </svg>
    <p>{title}</p>
    {children}
  </div>;
}
