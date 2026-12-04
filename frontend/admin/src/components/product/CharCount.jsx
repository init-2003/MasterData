import React from 'react';

const grouped = new Intl.NumberFormat('en-US');

// The line under a text box: how many characters it may have, and how many it has now. Past the limit it
// turns red and says by how many, as the text cannot be saved until that much is taken out.
export function CharCount({ length, limit }) {
  if (length > limit) {
    return <p className="inline-error" role="alert">
      ยาวเกิน {grouped.format(limit)} ตัวอักษรอยู่ {grouped.format(length - limit)} ตัว ({grouped.format(length)}/{grouped.format(limit)}) กรุณาลบออกก่อนบันทึก
    </p>;
  }
  return <p className="muted">ไม่เกิน {grouped.format(limit)} ตัวอักษร ({grouped.format(length)}/{grouped.format(limit)})</p>;
}
