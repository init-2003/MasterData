import React from 'react';
import { useTranslation } from 'react-i18next';

// Wraps a promotion image in its link, opened in a new tab. Without a web address the image is not clickable.
export function ImageLink({ href, className, tabIndex, children }) {
  const { t } = useTranslation();
  if (!/^https?:\/\//i.test(href ?? '')) return children;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer" draggable={false} tabIndex={tabIndex}>
    {children}<span className="sr-only">{t('common.newTab')}</span>
  </a>;
}
