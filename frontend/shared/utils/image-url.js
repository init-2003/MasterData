import { apiBaseUrl } from './api-base.js';

// Appends a thumbnail width (?w=160, 480, 960) only to product image URLs served by our API.
// External image URLs are returned unchanged so third-party or signed links are never altered.
export function productThumbUrl(url, width = 480) {
  if (!url) return '';
  try {
    const api = new URL(apiBaseUrl());
    const parsed = new URL(url, api.origin);
    if (parsed.origin !== api.origin) return url;
    const isProductImage = parsed.pathname.includes('/product-images/')
      || parsed.pathname.endsWith('/admin/product-image')
      || parsed.searchParams.has('path');
    if (!isProductImage) return url;
    parsed.searchParams.set('w', String(width));
    return url.startsWith('/') ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();
  } catch {
    return url;
  }
}
