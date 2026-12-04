import { imageDrafts } from '../services/image-drafts.js';
import { writeWebsiteDraftFile } from '../services/website-image-drafts.js';

// The tab's own id for draft keys. It names the tab, not the user, so it stays.
const KEEP = new Set(['sptc.image-draft-tab']);
const isAppKey = (key) => typeof key === 'string' && (key.startsWith('sptc.') || key.startsWith('["sptc.'));

// Forgets everything this tab remembered for the signed-in user: filters, sort, page size, views,
// open page and panel, and unsaved drafts with their files. The theme and the remembered username
// live in localStorage and are kept on purpose.
export function forgetSessionMemory(draftToken) {
  let keys = [];
  try {
    for (let index = 0; index < sessionStorage.length; index++) keys.push(sessionStorage.key(index));
  } catch { return; }
  keys = keys.filter((key) => isAppKey(key) && !KEEP.has(key));
  for (const key of keys) {
    if (key.startsWith('["sptc.website-image-editor"')) {
      try {
        const token = JSON.parse(sessionStorage.getItem(key))?.token;
        if (typeof token === 'string') void writeWebsiteDraftFile(token, null).catch(() => {});
      } catch { /* An unreadable draft has no file to remove. */ }
    }
    try { sessionStorage.removeItem(key); } catch { /* Storage is unavailable. */ }
  }
  // Product picture drafts are stored under keys that start with this tab's id.
  if (draftToken && typeof indexedDB !== 'undefined') {
    void imageDrafts.removePrefix(JSON.stringify([draftToken]).slice(0, -1) + ',').catch(() => {});
  }
}
