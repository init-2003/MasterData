import React from 'react';

// Flat drawings for the order form, in the shop's colours. They only decorate: the words beside each say what it is.
const dark = '#0f766e';
const teal = '#1fcfbb';
const lime = '#93d633';
const pale = '#cdeee8';
const skin = '#f2c29b';

function Art({ className = 'payment-art', children }) {
  return <svg className={className} viewBox="0 0 96 72" aria-hidden="true" focusable="false">
    <ellipse cx="48" cy="66" rx="44" ry="4" fill={pale} />
    {children}
  </svg>;
}

// A van on its way with the parcels.
export function DeliveryArt() {
  return <Art className="delivery-art">
    <g stroke={teal} strokeWidth="3" strokeLinecap="round">
      <path d="M3 27h13M8 37h9M5 47h12" />
    </g>
    <rect x="21" y="16" width="42" height="40" rx="3" fill={teal} />
    <rect x="30" y="26" width="23" height="21" rx="1.5" fill={lime} />
    <rect x="38.5" y="26" width="6" height="9" fill="#fff" />
    <path d="M63 27h15l12 15v14H63z" fill={dark} />
    <path d="M68 31h8l8 11H68z" fill="#fff" />
    <rect x="19" y="54" width="73" height="5" rx="1.5" fill={dark} />
    <g fill={dark} stroke="#fff" strokeWidth="2.5">
      <circle cx="34" cy="59" r="8" />
      <circle cx="76" cy="59" r="8" />
    </g>
    <g fill={pale}>
      <circle cx="34" cy="59" r="2.5" />
      <circle cx="76" cy="59" r="2.5" />
    </g>
  </Art>;
}

// A bank, and a phone sending money to it.
export function TransferArt() {
  return <Art>
    <path d="M6 26 31 10l25 16z" fill={dark} />
    <circle cx="31" cy="20" r="3.5" fill={lime} />
    <rect x="8" y="26" width="46" height="5" fill={teal} />
    <g fill="#fff" stroke={dark} strokeWidth="1.5">
      <rect x="13" y="33" width="7" height="22" />
      <rect x="27.5" y="33" width="7" height="22" />
      <rect x="42" y="33" width="7" height="22" />
    </g>
    <rect x="8" y="56" width="46" height="5" fill={teal} />
    <rect x="4" y="61" width="54" height="5" rx="1" fill={dark} />
    <rect x="60" y="18" width="30" height="48" rx="5" fill={dark} />
    <rect x="63" y="24" width="24" height="35" rx="1.5" fill="#fff" />
    <rect x="71" y="20.5" width="8" height="1.5" rx=".75" fill={pale} />
    <circle cx="75" cy="41" r="10" fill={lime} />
    <path d="M80 41H69m5-5-5 5 5 5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </Art>;
}

// A parcel arriving, and a hand paying for it.
export function CashOnDeliveryArt() {
  return <Art>
    <path d="M6 30 26 21l20 9-20 9z" fill={lime} />
    <path d="M6 30l20 9v27L6 57z" fill={teal} />
    <path d="M46 30l-20 9v27l20-9z" fill={dark} />
    <path d="m14 26.4 20 9v10l-5-2.5v-5.2l-20-9z" fill="#fff" />
    <rect x="52" y="22" width="36" height="21" rx="2" fill={lime} transform="rotate(-9 70 32.5)" />
    <circle cx="70" cy="32.5" r="6.5" fill="#fff" />
    <circle cx="70" cy="32.5" r="2.5" fill={dark} />
    <circle cx="84" cy="15" r="8" fill="#f5b933" />
    <circle cx="84" cy="15" r="4.5" fill="none" stroke="#fff" strokeWidth="1.5" />
    <path d="M52 47c6-5 12-6 19-3l9 1c4 .5 4 6 0 6.500l-12 1 14-1.500 6-4c4-2 7 2 4 5l-9 8c-3 2.500-6 3-10 3H62l-10 4z" fill={skin} />
    <path d="m46 47 8-3 6 20-8 3z" fill={dark} />
  </Art>;
}
