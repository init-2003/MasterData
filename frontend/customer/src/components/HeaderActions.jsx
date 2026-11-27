import React from 'react';
import { CircleUserRound, ShoppingBag } from 'lucide-react';
import { cartNotice, signInNotice } from '../config/storefront.js';

// Placeholders for customer sign-in and the cart. Neither system exists yet,
// so pressing a button only says so. The cart count stays at zero.
export function HeaderActions({ notice = '', announce }) {
  return <div className="store-actions">
    <button type="button" className="store-action" onClick={() => announce(signInNotice)}>
      <CircleUserRound aria-hidden="true" />
      <span>เข้าสู่ระบบ</span>
    </button>
    <button type="button" className="store-action store-action-cart" aria-label="ตะกร้า มีสินค้า 0 รายการ"
      onClick={() => announce(cartNotice)}>
      <span className="store-cart-icon" aria-hidden="true">
        <ShoppingBag />
        <span className="store-cart-count">0</span>
      </span>
      <span>ตะกร้า</span>
    </button>
    <p className="store-action-notice" role="status">{notice}</p>
  </div>;
}
