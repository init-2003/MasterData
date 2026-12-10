import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import placeholderLogo from '../../../../shared/assets/favicon-transparent.png';
import { FadeImage } from '../common/FadeImage.jsx';

// Shows the product photo, or the SPTC logo when there is none or it fails to load. The logo says
// nothing in words on screen; the words stay for those who hear the page.
export function ProductImage({ src, alt = '' }) {
  const { t } = useTranslation();
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return <span className="image-placeholder" role="img" aria-label={t('product.noImage')}>
      <img src={placeholderLogo} alt="" />
    </span>;
  }

  return <FadeImage className="product-photo" src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
    onError={() => setFailedSrc(src)} />;
}
