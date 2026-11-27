import React, { useState } from 'react';
import placeholderLogo from '../../../shared/assets/favicon-transparent.png';

// Shows the product photo, or the SPTC placeholder when there is none or it fails to load.
export function ProductImage({ src, alt = '' }) {
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return <span className="image-placeholder">
      <img src={placeholderLogo} alt="" />
      <span>ยังไม่มีรูปสินค้า</span>
    </span>;
  }

  return <img className="product-photo" src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer"
    onError={() => setFailedSrc(src)} />;
}
