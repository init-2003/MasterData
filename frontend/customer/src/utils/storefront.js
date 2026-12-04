// Storefront content that is not managed in the admin console. Rebuild after editing.

// The shop's pages, shown as marks before the announcement. A mark with an empty address is only a mark, with no link.
// Use full web addresses, such as 'https://www.facebook.com/<page>' or 'https://line.me/R/ti/p/<id>'.
export const socialLinks = { facebook: '', line: '' };

// Product rows, in display order. Each name must match a product type exactly; names that
// are not in the type list are skipped.
export const productRowTypes = ['เครื่องสำอาง', 'บำรุงผม', 'ครีมซอง', 'โลชั่น', 'สบู่', 'ลิป'];

export const productRowSize = 12;

export const carouselIntervalMs = 5000;

// How often the home page asks again for the slides and promotions, so that what the back office turns on or off
// shows without a reload. It asks only while on the home page and in sight, with slight jitter to spread load,
// and immediately when returning to the home page or back into sight.
export const storefrontRefreshMs = 60000;
export const storefrontJitterMs = 5000;

