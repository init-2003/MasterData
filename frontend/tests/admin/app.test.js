import { afterEach, expect, it, vi } from 'vitest';
import { createAppModel } from '../../admin/src/store/app-model.js';
import { createAppStore } from '../../admin/src/store/store.js';
import { createAuth } from '../../admin/src/store/auth.js';

vi.mock('../../admin/src/utils/dialog.js', () => ({ dialog: { fire: vi.fn() } }));
const drafts = vi.hoisted(() => new Map());
vi.mock('../../admin/src/services/image-drafts.js', () => ({ imageDrafts: {
  get: async (key) => drafts.get(key),
  put: async (key, value) => { drafts.set(key, value); },
  remove: async (key) => { drafts.delete(key); },
} }));
afterEach(() => vi.unstubAllGlobals());

it('restarts the toast timeout on repeated notifications and supports dismissal', () => {
  vi.useFakeTimers();
  try {
    const app = createAppModel();
    app.showImageToast('คัดลอกแล้ว');
    vi.advanceTimersByTime(3000);
    app.showImageToast('คัดลอกแล้ว');
    expect(app.imageToastVersion).toBe(2);
    vi.advanceTimersByTime(1500);
    expect(app.imageToast).toBe('คัดลอกแล้ว');
    app.dismissImageToast();
    expect(app.imageToast).toBe('');
    vi.advanceTimersByTime(4000);
    expect(app.imageToast).toBe('');
  } finally { vi.useRealTimers(); }
});

it('remembers only the username after successful login and forgets it when unchecked', async () => {
  const data = new Map();
  vi.stubGlobal('localStorage', { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) });
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'invalid_credentials' }), { status: 401 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ user: { username: 'operator' }, csrf: 'new', demo: true }))));
  const app = createAuth();
  Object.assign(app, { csrf: 'token', username: 'operator', password: 'wrong', restoreSidebarPreference() {}, loadTypes() {}, loadUnits() {}, loadProducts() {}, $nextTick() {} });
  app.setRememberUsername(true);
  await app.signIn();
  expect(data.size).toBe(0);
  app.password = 'correct';
  await app.signIn();
  expect(data.get('sptc.remembered-username')).toBe('operator');
  expect([...data.values()]).toEqual(['operator']);
  expect(createAuth()).toMatchObject({ username: 'operator', rememberUsername: true, password: '' });
  app.setRememberUsername(false);
  expect(data.size).toBe(0);
});

it('restores sidebar visibility per viewport after refresh', () => {
  const data = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const desktop = createAppModel();
  desktop.$nextTick = () => {};
  desktop.toggleSidebar();
  expect(createAppModel().sidebarOpen).toBe(false);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  const mobile = createAppModel();
  expect(mobile.sidebarOpen).toBe(false);
  mobile.$nextTick = () => {};
  mobile.toggleSidebar();
  expect(createAppModel().sidebarOpen).toBe(true);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  expect(createAppModel().sidebarOpen).toBe(false);
});

it('opens the desktop sidebar without blocking content and uses a modal menu on mobile', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const desktop = createAppModel();
  expect(desktop.sidebarOpen).toBe(true);
  expect(desktop.backgroundInert).toBe(false);
  expect(desktop.sidebarRole).toBeNull();
  desktop.$nextTick = () => {};
  desktop.toggleSidebar();
  expect(desktop.sidebarOpen).toBe(false);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  const mobile = createAppModel();
  expect(mobile.sidebarOpen).toBe(false);
  mobile.$nextTick = () => {};
  mobile.toggleSidebar();
  expect(mobile.sidebarRole).toBe('dialog');
  expect(mobile.backgroundInert).toBe(true);
});

it('keeps keyboard focus within the sidebar when tabbing past the last menu', () => {
  const close = { focus: vi.fn() };
  const link = { focus: vi.fn() };
  vi.stubGlobal('document', { activeElement: link });
  const app = createAppModel();
  app.isCompact = true;
  app.sidebarOpen = true;
  app.$refs = { sidebarClose: close, lastSidebarLink: link };
  const event = { shiftKey: false, preventDefault: vi.fn() };
  app.handleSidebarTab(event);
  expect(event.preventDefault).toHaveBeenCalledOnce();
  expect(close.focus).toHaveBeenCalledOnce();
});

it('restores edit fields and staged image deletion with their original conflict values', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });
  const first = createAppModel();
  first.user = { username: 'demo' };
  first.detailOpen = true;
  first.selectedProduct = { id: 'P1', price: '12.00' };
  first.note = 'เดิม'; first.shortNote = 'ย่อเดิม';
  first.imageSlots = [{ slot: 1, path: 'P1/old.png', missing: false }];
  first.startDetailEdit();
  first.priceInput = '15.00'; first.noteInput = 'ใหม่'; first.shortNoteInput = 'ย่อใหม่';
  first.stageImageDelete(first.imageSlots[0]);

  const restored = createAppModel();
  restored.user = { username: 'demo' };
  restored.detailOpen = true;
  restored.selectedProduct = { id: 'P1', price: '13.00' };
  restored.note = 'เปลี่ยนจากที่อื่น'; restored.shortNote = 'เปลี่ยนจากที่อื่น';
  restored.imageSlots = [{ slot: 1, path: 'P1/new.png', missing: false }];
  restored.restoreDetailEdit();
  expect(restored.editingDetail).toBe(true);
  expect([restored.priceInput, restored.noteInput, restored.shortNoteInput]).toEqual(['15.00', 'ใหม่', 'ย่อใหม่']);
  expect([restored.selectedProduct.price, restored.note, restored.shortNote]).toEqual(['12.00', 'เดิม', 'ย่อเดิม']);
  expect(restored.imageSlots[0]).toMatchObject({ deletePending: true, expectedDeletePath: 'P1/old.png' });
});

it('sends the chosen product sort from page 1, remembers it and ignores unknown values', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });
  const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 })));
  vi.stubGlobal('fetch', fetch);
  const params = (call) => new URL(fetch.mock.calls[call][0], 'http://localhost').searchParams;
  const app = createAppModel();

  await app.loadProducts(1);
  expect([params(0).has('sort'), params(0).has('dir')]).toEqual([false, false]);
  app.page = 3;
  await app.changeSort('price-desc');
  expect([params(1).get('sort'), params(1).get('dir'), params(1).get('page')]).toEqual(['price', 'desc', '1']);
  expect(createAppModel().sortValue).toBe('price-desc');
  await app.changeSort('cost-asc');
  expect(app.sortValue).toBe('');
  expect(params(2).has('sort')).toBe(false);
  storage.set('sptc.product-sort', 'cost-asc');
  expect(createAppModel().sortValue).toBe('');
});

it('drops a remembered category or unit that no longer exists and loads the list without it', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map([['sptc.product-type', 'ลบไปแล้ว'], ['sptc.product-unit', 'กล่อง']]);
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });
  const fetch = vi.fn().mockImplementation(async (url) => {
    const href = String(url);
    if (href.includes('product-types')) return new Response(JSON.stringify({ items: ['กระเบื้อง', 'งานประปา'] }));
    if (href.includes('product-units')) return new Response(JSON.stringify({ items: ['กล่อง', 'ชิ้น'] }));
    return new Response(JSON.stringify({ items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 }));
  });
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  expect([app.selectedType, app.selectedUnit]).toEqual(['ลบไปแล้ว', 'กล่อง']);
  app.catalogLoaded = true;
  await app.loadTypes();
  await app.loadUnits();
  await vi.waitFor(() => expect(app.productsBusy).toBe(false));
  expect([app.selectedType, app.selectedUnit]).toEqual(['', 'กล่อง']);
  expect(storage.has('sptc.product-type')).toBe(false);
  const productCalls = fetch.mock.calls.map(([url]) => new URL(url, 'http://localhost')).filter((url) => url.pathname.endsWith('/products'));
  expect(productCalls).toHaveLength(1);
  expect([productCalls[0].searchParams.get('type'), productCalls[0].searchParams.get('unit')]).toEqual(['', 'กล่อง']);
});

it('forgets everything the tab remembered when the session ends, except the tab id and other sites', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map([
    ['sptc.image-draft-tab', 'tab-1'],
    ['sptc.product-sort', 'price-desc'], ['sptc.product-type', 'กระเบื้อง'], ['sptc.product-unit', 'กล่อง'],
    ['sptc.page-size', '20'], ['sptc.product-view', 'grid'], ['sptc.show-product-images', 'true'],
    ['sptc.website-image-view.promo-sale', 'card'], ['sptc.website-image-level.promotion-level', '2'],
    ['sptc.active-page.demo', 'promo-sale'], ['sptc.sidebar.desktop', 'closed'],
    ['sptc.open-product', '{"id":"1"}'], ['sptc.product-edit', '{}'],
    [JSON.stringify(['sptc.website-image-editor', 'demo', 'promo-sale']), JSON.stringify({ token: 'draft-1' })],
    ['other-site.setting', 'keep'],
  ]);
  vi.stubGlobal('sessionStorage', {
    get length() { return storage.size; },
    key: (index) => [...storage.keys()][index] ?? null,
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  });
  const app = createAppModel();
  expect([app.sortValue, app.pageSize]).toEqual(['price-desc', 20]);
  app.clearCatalog();
  expect([...storage.keys()].sort()).toEqual(['other-site.setting', 'sptc.image-draft-tab']);
  expect([app.sortValue, app.selectedType, app.selectedUnit, app.pageSize]).toEqual(['', '', '', 50]);
  const fresh = createAppModel();
  expect([fresh.sortValue, fresh.pageSize, fresh.sidebarOpen]).toEqual(['', 50, true]);
});

it('refreshes the list, filter choices and pictures for the same page, filters and sort', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });
  const fetch = vi.fn().mockImplementation(async (url) => {
    const href = String(url);
    if (href.includes('product-types')) return new Response(JSON.stringify({ items: ['งานประปา'] }));
    if (href.includes('product-units')) return new Response(JSON.stringify({ items: ['ชิ้น'] }));
    return new Response(JSON.stringify({ items: [], page: 3, pageSize: 20, total: 60, totalPages: 3 }));
  });
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  Object.assign(app, { page: 3, pageSize: 20, search: 'ท่อ', selectedType: 'งานประปา', sortValue: 'price-desc' });
  const version = app.catalogImageVersion;
  await new Promise((resolve) => setTimeout(resolve, 2));
  await app.refreshCatalog();
  const paths = fetch.mock.calls.map(([url]) => new URL(url, 'http://localhost'));
  expect(paths.map((url) => url.pathname.split('/').pop()).sort()).toEqual(['product-types', 'product-units', 'products']);
  const products = paths.find((url) => url.pathname.endsWith('/products')).searchParams;
  expect(['page', 'pageSize', 'q', 'type', 'sort', 'dir'].map((key) => products.get(key))).toEqual(['3', '20', 'ท่อ', 'งานประปา', 'price', 'desc']);
  expect(app.catalogImageVersion).toBeGreaterThan(version);
  app.productsBusy = true;
  expect(app.refreshCatalog()).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('opens the same page and search after a browser reload', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: (key) => storage.delete(key) });
  const fetch = vi.fn().mockImplementation(async (url) => {
    const href = String(url);
    if (!href.includes('/products')) return new Response(JSON.stringify({ items: [] }));
    const page = Number(new URL(href, 'http://localhost').searchParams.get('page'));
    return new Response(JSON.stringify({ items: [{ id: String(page), code: `SP-${page}` }], page, pageSize: 50, total: 293, totalPages: 6 }));
  });
  vi.stubGlobal('fetch', fetch);
  const first = createAppModel();
  first.searchInput = 'ท่อ';
  await first.submitSearch();
  await first.loadProducts(4);

  const reloaded = createAppModel();
  expect([reloaded.search, reloaded.searchInput, reloaded.page, reloaded.totalPages, reloaded.showPagination]).toEqual(['ท่อ', 'ท่อ', 4, 6, true]);
  reloaded.ensureCatalog();
  await vi.waitFor(() => expect(reloaded.productsBusy).toBe(false));
  const query = new URL(fetch.mock.calls.at(-1)[0], 'http://localhost').searchParams;
  expect([query.get('q'), query.get('page')]).toEqual(['ท่อ', '4']);

  storage.set('sptc.product-page', JSON.stringify({ page: 9, total: 5, totalPages: 2 }));
  expect([createAppModel().page, createAppModel().total]).toEqual([1, 0]);
});

it('keeps the rows and page numbers on screen while refreshing, and the page numbers while paging', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  let reply;
  const fetch = vi.fn().mockImplementation(async (url) => {
    if (!String(url).includes('/products')) return new Response(JSON.stringify({ items: [] }));
    await new Promise((resolve) => { reply = resolve; });
    return new Response(JSON.stringify({ items: [{ id: '2', code: 'SP-2' }], page: 2, pageSize: 1, total: 3, totalPages: 3 }));
  });
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  Object.assign(app, { items: [{ id: '1', code: 'SP-1' }], page: 2, pageSize: 1, total: 3, totalPages: 3 });
  const refreshed = app.refreshCatalog();
  await vi.waitFor(() => expect(reply).toBeTypeOf('function'));
  expect(app.items).toEqual([{ id: '1', code: 'SP-1' }]);
  expect([app.showPagination, app.showListSpinner, app.atLastPage]).toEqual([true, false, true]);
  reply();
  await refreshed;
  expect(app.items).toEqual([{ id: '2', code: 'SP-2' }]);
  expect([app.refreshing, app.productsBusy]).toEqual([false, false]);

  reply = undefined;
  const paged = app.nextPage();
  await vi.waitFor(() => expect(reply).toBeTypeOf('function'));
  expect([app.items.length, app.showPagination, app.showListSpinner, app.page, app.atLastPage]).toEqual([0, true, true, 3, true]);
  reply();
  await paged;
});

it('searches for the code of a product chosen from the suggestions', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  Object.assign(app, { searchInput: 'สี', page: 4 });
  await app.searchFor('0010002');
  expect(app.searchInput).toBe('0010002');
  expect(app.search).toBe('0010002');
  const query = new URL(fetch.mock.calls.at(-1)[0], 'http://localhost').searchParams;
  expect([query.get('q'), query.get('page')]).toEqual(['0010002', '1']);
});

it('asks for eight suggestions within the chosen category and unit', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ items: [{ id: '1', code: 'SP-1', name: 'ท่อ' }], page: 1, pageSize: 8, total: 25, totalPages: 4 })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  Object.assign(app, { selectedType: 'งานประปา', selectedUnit: 'เส้น', page: 3, sortValue: 'price-desc' });
  const suggestions = await app.suggestProducts('ท่อ', new AbortController().signal);
  expect(suggestions).toEqual({ items: [{ id: '1', code: 'SP-1', name: 'ท่อ' }], total: 25 });
  const query = new URL(fetch.mock.calls[0][0], 'http://localhost').searchParams;
  expect(['q', 'type', 'unit', 'page', 'pageSize'].map((key) => query.get(key))).toEqual(['ท่อ', 'งานประปา', 'เส้น', '1', '8']);
  expect(app.page).toBe(3);
});

it('combines authentication and product state without freezing reactive getters', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [], page: 1, pageSize: 15, total: 0, totalPages: 1 })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.booting = false;
  expect(app.showLogin).toBe(true);
  app.applySession({ user: { username: 'demo' }, csrf: 'token', demo: true });
  expect(app.showCatalog).toBe(true);
  expect(app.accountName).toBe('demo');
  app.togglePassword();
  expect(app.passwordType).toBe('text');
  app.selectedType = 'กระเบื้อง';
  app.selectedUnit = 'กล่อง';
  app.searchInput = ' สินค้า ';
  await app.submitSearch();
  const url = new URL(fetch.mock.calls[0][0], 'http://localhost');
  expect(url.searchParams.get('q')).toBe('สินค้า');
  expect(url.searchParams.get('type')).toBe('กระเบื้อง');
  expect(url.searchParams.get('unit')).toBe('กล่อง');
  expect(app.showEmpty).toBe(true);
  app.clearCatalog();
  expect(app.selectedType).toBe('');
  expect(app.selectedUnit).toBe('');
});

it('notifies React when top-level and nested product state change', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const store = createAppStore();
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  store.app.booting = false;
  store.app.imageSlots = [{ slot: 1, preview: '' }];
  store.app.imageSlots[0].preview = 'data:image/png;base64,example';
  expect(listener).toHaveBeenCalledTimes(3);
  expect(store.snapshot()).toBe(3);
  unsubscribe();
});

it('loads and saves a short note with the original value for conflict detection', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ note: 'เดิม' })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.selectedProduct = { id: 'P1' };
  app.csrf = 'token';
  await app.loadShortNote();
  expect(app.shortNoteInput).toBe('เดิม');
  app.editingShortNote = true;
  app.shortNoteInput = 'ใหม่';
  await app.saveShortNote();
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ id: 'P1', expectedNote: 'เดิม', note: 'ใหม่' });
  expect(app.shortNote).toBe('ใหม่');
  expect(app.editingShortNote).toBe(false);
});

it('takes the size of the short note from the server, as the column has a size of its own', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ note: 'เดิม', maxLength: 100 }))));
  const app = createAppModel();
  app.selectedProduct = { id: 'P1' };
  expect(app.shortNoteLimit).toBe(255);
  await app.loadShortNote();
  expect(app.shortNoteLimit).toBe(100);
  // Longer than that is refused here, with the real size in the message, and nothing is sent.
  app.shortNoteInput = 'ก'.repeat(101);
  await app.saveDetail();
  expect(app.shortNoteError).toContain('100');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('saves both selected images and retains a failed image for retry', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  vi.stubGlobal('FileReader', class { readAsDataURL() { this.result = 'data:image/png;base64,AA'; this.onload(); } });
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ path: 'P1/one.png' })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'failed' }), { status: 500 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ path: 'P1/two.png' })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.selectedProduct = { id: 'P1' };
  app.csrf = 'token';
  app.imageSlots = [{ slot: 1, path: null, missing: true }, { slot: 2, path: null, missing: true }];
  for (const image of app.imageSlots) app.selectImage({ target: { files: [new File(['test'], 'image.png', { type: 'image/png' })], value: 'image.png' } }, image);
  await app.uploadImages();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(app.imageSlots[0].path).toBe('P1/one.png');
  expect(app.imageSlots[0].pending).toBe(false);
  expect(app.imageSlots[1].pending).toBe(true);
  expect(app.imageSlots[1].error).toContain('อัปโหลดรูปไม่ได้');
  expect(app.imageSaveMessage).toContain('รูปที่ 1');
  await app.uploadImages();
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(app.imageSlots[1].path).toBe('P1/two.png');
  expect(app.imageSlots[1].pending).toBe(false);
  expect(app.imageToast).toBe('บันทึกรูปสินค้าแล้ว');
});

it('validates dropped images and allows cancelling a selected file', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  vi.stubGlobal('FileReader', class { readAsDataURL() { this.result = 'data:image/png;base64,AA'; this.onload(); } });
  const app = createAppModel();
  const image = { slot: 1, path: null, missing: true };
  app.imageSlots = [image];
  app.selectImageFile(new File(['bad'], 'bad.txt', { type: 'text/plain' }), image);
  expect(image.invalid).toBe(true);
  expect(image.error).toContain('JPEG');
  app.selectImageFile(new File(['test'], 'image.png', { type: 'image/png' }), image);
  expect(image.pending).toBe(true);
  expect(image.preview).toContain('data:image/png');
  app.cancelImages();
  expect(image.pending).toBe(false);
  expect(image.preview).toBe('');
});

it('restores an open product using fresh data for the same user', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  vi.stubGlobal('document', { activeElement: null });
  const saved = JSON.stringify({ id: 'P1', code: 'P1', username: 'demo' });
  vi.stubGlobal('sessionStorage', { getItem: () => saved, setItem: vi.fn(), removeItem: vi.fn() });
  const fresh = { id: 'P1', code: 'P1', name: 'ชื่อใหม่', price: '12.00' };
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [fresh], totalPages: 1 })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.user = { username: 'demo' };
  app.$nextTick = () => {};
  app.loadImages = vi.fn();
  app.loadNote = vi.fn();
  app.loadShortNote = vi.fn();
  app.loadPrices = vi.fn();
  await app.restoreProduct();
  expect(app.detailOpen).toBe(true);
  expect(app.selectedProduct).toEqual(fresh);
  expect(app.loadImages).toHaveBeenCalledOnce();
});

it('restores a pending image after reload and removes it on cancellation', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  vi.stubGlobal('sessionStorage', { getItem: () => 'tab-1', setItem: vi.fn(), removeItem: vi.fn() });
  vi.stubGlobal('FileReader', class { readAsDataURL() { this.result = 'data:image/png;base64,AA'; this.onload(); } });
  const first = createAppModel();
  first.user = { username: 'demo' };
  first.selectedProduct = { id: 'P1' };
  first.detailOpen = true;
  first.imageSlots = [{ slot: 1, path: 'old.png', missing: false }];
  first.selectImageFile(new File(['test'], 'new.png', { type: 'image/png' }), first.imageSlots[0]);
  await vi.waitFor(() => expect(first.imageDraftSaving).toBe(0));
  const refreshed = createAppModel();
  refreshed.user = { username: 'demo' };
  refreshed.selectedProduct = { id: 'P1' };
  refreshed.detailOpen = true;
  refreshed.imageSlots = [{ slot: 1, path: 'changed.png', missing: false }];
  await refreshed.restoreImageDrafts();
  expect(refreshed.imageSlots[0].pending).toBe(true);
  expect(refreshed.imageSlots[0].expectedPath).toBe('old.png');
  refreshed.cancelImages();
  await vi.waitFor(() => expect(drafts.size).toBe(0));
});

it('saves changed fields together and retains failed changes for retry', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'note_changed' }), { status: 409 }));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.selectedProduct = { id: 'P1', price: '10.00' };
  app.csrf = 'token';
  app.note = 'เดิม';
  app.shortNote = null;
  app.loadProducts = vi.fn();
  app.startDetailEdit();
  app.priceInput = '12.00';
  app.noteInput = 'ใหม่';
  await app.saveDetail();
  expect(app.selectedProduct.price).toBe('12.00');
  expect(app.originalPriceInput).toBe('12.00');
  expect(app.noteInput).toBe('ใหม่');
  expect(app.note).toBe('เดิม');
  expect(app.editingDetail).toBe(true);
  expect(app.detailSaveError).toContain('ราคาขาย');
  expect(app.detailSaveError).toContain('รายละเอียดสินค้า');
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('stages image deletion until saving and rejects invalid price before requests', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.selectedProduct = { id: 'P1', price: '10.00' };
  app.imageSlots = [{ slot: 1, path: 'P1/one.png', missing: false }];
  app.startDetailEdit();
  app.stageImageDelete(app.imageSlots[0]);
  expect(app.imageSlots[0].deletePending).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
  app.priceInput = 'invalid';
  await app.saveDetail();
  expect(fetch).not.toHaveBeenCalled();
  expect(app.priceError).toBeTruthy();
  app.priceInput = '10.00';
  await app.saveDetail();
  expect(fetch).toHaveBeenCalledOnce();
  expect(app.imageSlots[0].path).toBeNull();
  expect(app.editingDetail).toBe(false);
});

it('shows error and success toasts for login, logout, and session expiration', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'invalid_credentials' }), { status: 401 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ user: { username: 'operator' }, csrf: 'new', demo: false })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ user: null, csrf: 'logged-out', demo: false })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 }));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  Object.assign(app, { csrf: 'token', username: 'operator', password: 'wrong', loadTypes() {}, loadUnits() {}, loadProducts: vi.fn(), $nextTick() {} });
  await app.signIn();
  expect(app.imageToastType).toBe('error');
  expect(app.imageToast).toBe(app.loginError);
  app.password = 'correct';
  await app.signIn();
  expect(app.imageToastType).toBe('success');
  expect(app.imageToast).toBe('เข้าสู่ระบบแล้ว');
  await app.signOut();
  expect(app.imageToastType).toBe('success');
  expect(app.imageToast).toBe('ออกจากระบบแล้ว');
  const sessionApp = createAppModel();
  sessionApp.user = { username: 'operator' };
  await sessionApp.loadProducts(1);
  expect(sessionApp.user).toBeNull();
  expect(sessionApp.imageToastType).toBe('error');
  expect(sessionApp.imageToast).toBe('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง');
});

it('shows error toast when detail validation or saving fails', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'failed' }), { status: 500 }));
  vi.stubGlobal('fetch', fetch);
  const app = createAppModel();
  app.selectedProduct = { id: 'P1', price: '10.00' };
  app.csrf = 'token';
  app.startDetailEdit();
  app.priceInput = 'bad';
  await app.saveDetail();
  expect(app.imageToastType).toBe('error');
  expect(app.imageToast).toBe(app.detailSaveError);
  app.priceInput = '12.00';
  await app.saveDetail();
  expect(app.imageToastType).toBe('error');
  // Nothing was saved, so the toast must not claim a partial failure.
  expect(app.imageToast).toBe('บันทึกข้อมูลสินค้าไม่สำเร็จ กรุณาตรวจสอบ');
  expect(app.imageToastAnnounce).toBe(false);

  // The price saves but the note fails: that is a partial failure.
  fetch.mockImplementation(async (url) => String(url).includes('update-product-note')
    ? new Response(JSON.stringify({ error: 'failed' }), { status: 500 })
    : new Response(JSON.stringify({ items: [], total: 0, page: 1, totalPages: 1 })));
  app.noteInput = 'คำอธิบายใหม่';
  await app.saveDetail();
  expect(app.imageToast).toBe('บันทึกข้อมูลบางส่วนไม่สำเร็จ กรุณาตรวจสอบ');
});

it('saves pasted product image URLs, restores URL drafts across reload, and validates 200-byte limit', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });
  const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
    ok: true,
    path: 'https://cdn.example.com/products/tile.webp',
    imageUrl: 'https://cdn.example.com/products/tile.webp',
    sourceType: 'url',
  })));
  vi.stubGlobal('fetch', fetch);

  const first = createAppModel();
  first.user = { username: 'demo' };
  first.csrf = 'token';
  first.detailOpen = true;
  first.selectedProduct = { id: 'P1', code: 'P1', price: '10.00' };
  first.productImageConfig = { uploadEnabled: true, allowedImageHosts: ['cdn.example.com'], maxImageUrlLength: 200, slotMaxLengths: { '1': 200, '2': 200 } };
  first.imageSlots = [
    { slot: 1, path: null, missing: true, mode: 'upload', originalUrl: '', urlInput: '' },
    { slot: 2, path: null, missing: true, mode: 'upload', originalUrl: '', urlInput: '' },
  ];
  first.startDetailEdit();
  first.switchImageMode(first.imageSlots[0], 'url');
  first.setImageUrlInput(first.imageSlots[0], 'https://cdn.example.com/' + 'a'.repeat(190) + '.jpg');
  expect(first.imageSlots[0].invalid).toBe(true);
  first.setImageUrlInput(first.imageSlots[0], 'https://cdn.example.com/products/tile.webp');
  expect(first.imageSlots[0].urlPending).toBe(true);
  expect(first.imageSlots[0].invalid).toBe(false);

  // Restore draft across refresh
  const restored = createAppModel();
  restored.user = { username: 'demo' };
  restored.csrf = 'token';
  restored.detailOpen = true;
  restored.selectedProduct = { id: 'P1', code: 'P1', price: '10.00' };
  restored.productImageConfig = first.productImageConfig;
  restored.imageSlots = [
    { slot: 1, path: null, missing: true, mode: 'upload', originalUrl: '', urlInput: '' },
    { slot: 2, path: null, missing: true, mode: 'upload', originalUrl: '', urlInput: '' },
  ];
  restored.restoreDetailEdit();
  expect(restored.imageSlots[0]).toMatchObject({ mode: 'url', urlInput: 'https://cdn.example.com/products/tile.webp', urlPending: true });

  await restored.saveDetail();
  expect(fetch).toHaveBeenCalledOnce();
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    id: 'P1',
    slot: 1,
    expected: null,
    imageUrl: 'https://cdn.example.com/products/tile.webp',
  });
  expect(restored.imageSlots[0]).toMatchObject({
    sourceType: 'url',
    imageUrl: 'https://cdn.example.com/products/tile.webp',
    urlPending: false,
    missing: false,
  });
  expect(restored.editingDetail).toBe(false);
});

it('ends booting after session check and loads products lazily when refreshing on a website image page', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map([['sptc.active-page.demo', 'promo-banner']]);
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });

  let resolveProducts;
  const fetch = vi.fn((url) => {
    const href = String(url);
    if (href.includes('session')) return Promise.resolve(new Response(JSON.stringify({ user: { username: 'demo' }, csrf: 'token', demo: true })));
    if (href.includes('products')) return new Promise((resolve) => { resolveProducts = resolve; });
    return Promise.resolve(new Response(JSON.stringify({ items: [] })));
  });
  vi.stubGlobal('fetch', fetch);

  // Refreshing on a website image page opens the shell without fetching products.
  const onImagePage = createAppModel();
  onImagePage.$nextTick = () => {};
  await onImagePage.init();
  expect(onImagePage.booting).toBe(false);
  expect(onImagePage.catalogLoaded).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(1);

  // Navigating to products loads the catalog on demand.
  await onImagePage.showProducts();
  expect(onImagePage.catalogLoaded).toBe(true);
  expect(onImagePage.productsBusy).toBe(true);
  resolveProducts(new Response(JSON.stringify({ items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 })));
  await vi.waitFor(() => expect(onImagePage.productsBusy).toBe(false));

  // Refreshing on the product page stops booting immediately while products continue loading in the page body.
  storage.set('sptc.active-page.demo', 'products');
  const onProductPage = createAppModel();
  onProductPage.$nextTick = () => {};
  await onProductPage.init();
  expect(onProductPage.booting).toBe(false);
  expect(onProductPage.productsBusy).toBe(true);
  resolveProducts(new Response(JSON.stringify({ items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 })));
  await vi.waitFor(() => expect(onProductPage.productsBusy).toBe(false));
});

it('loads, restores drafts, and saves multi-level prices (1-4) including clearing level 2-4 and partial failures', async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
  const storage = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) });
  const pricePayload = {
    multiLevel: true,
    prices: { 1: '100.00', 2: '90.00', 3: null, 4: '75.00' },
    levels: [
      { level: 1, label: 'ขายปลีก', price: '100.00' },
      { level: 2, label: 'ขายส่ง 1', price: '90.00' },
      { level: 3, label: 'ขายส่ง 2', price: null },
      { level: 4, label: 'พิเศษ', price: '75.00' },
    ],
  };
  const fetch = vi.fn(async (url, options) => {
    const href = String(url);
    if (href.includes('product-prices')) return new Response(JSON.stringify(pricePayload));
    if (href.includes('update-price')) {
      const body = JSON.parse(options.body);
      if (body.level === 4) return new Response(JSON.stringify({ error: 'price_changed' }), { status: 409 });
      return new Response(JSON.stringify({ ok: true, level: body.level ?? 1, price: body.price }));
    }
    return new Response(JSON.stringify({ items: [], total: 0, page: 1, totalPages: 1 }));
  });
  vi.stubGlobal('fetch', fetch);

  const app = createAppModel();
  app.user = { username: 'demo' };
  app.csrf = 'token';
  app.detailOpen = true;
  app.selectedProduct = { id: 'P1', price: '100.00' };
  await app.loadPrices();
  expect(app.priceMultiLevel).toBe(true);
  expect(app.levelPriceInputs).toEqual({ 2: '90.00', 3: '', 4: '75.00' });

  app.startDetailEdit();
  app.levelPriceInputs[2] = '';
  app.levelPriceInputs[3] = '82.50';
  app.levelPriceInputs[4] = '70.00';
  app.persistDetailEdit();

  // Draft restores level 2-4 edits and their original conflict values.
  const restored = createAppModel();
  restored.user = { username: 'demo' };
  restored.csrf = 'token';
  restored.detailOpen = true;
  restored.selectedProduct = { id: 'P1', price: '100.00' };
  await restored.loadPrices();
  restored.restoreDetailEdit();
  expect(restored.levelPriceInputs).toEqual({ 2: '', 3: '82.50', 4: '70.00' });

  await restored.saveDetail();
  const updates = fetch.mock.calls.filter(([url]) => String(url).includes('update-price')).map(([, opts]) => JSON.parse(opts.body));
  expect(updates).toEqual([
    { id: 'P1', level: 2, expectedPrice: '90.00', price: null },
    { id: 'P1', level: 3, expectedPrice: null, price: '82.50' },
    { id: 'P1', level: 4, expectedPrice: '75.00', price: '70.00' },
  ]);
  expect(restored.levelPriceEntry(2).price).toBeNull();
  expect(restored.levelPriceEntry(3).price).toBe('82.50');
  expect(restored.levelPriceErrors[4]).toContain('เปลี่ยนแปลงแล้ว');
  expect(restored.detailSaveError).toContain('ราคาขายระดับ 2');
  expect(restored.detailSaveError).toContain('ราคาขายระดับ 4');
  expect(restored.editingDetail).toBe(true);
});
