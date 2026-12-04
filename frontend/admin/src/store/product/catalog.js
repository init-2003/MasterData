import { request } from '../../services/api.js';
import { display, number, price, rowRange } from '../../utils/format.js';

// The empty value is the default order (code, ascending) and sends no sort parameters.
export const DEFAULT_SORT_LABEL = 'Code: Low to High';
export const SORT_OPTIONS = [
  { value: 'code-desc', label: 'Code: High to Low' },
  { value: 'name-asc', label: 'Name: ก to ฮ' },
  { value: 'name-desc', label: 'Name: ฮ to ก' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];
const SORT_KEY = 'sptc.product-sort';
const TYPE_KEY = 'sptc.product-type';
const UNIT_KEY = 'sptc.product-unit';
const SEARCH_KEY = 'sptc.product-search';
// The last page shown and its totals, so a browser reload opens the same page and shows its numbers at once.
const PAGE_KEY = 'sptc.product-page';
const knownSort = (value) => (SORT_OPTIONS.some((option) => option.value === value) ? value : '');
const wholeNumber = (value, min) => (Number.isInteger(value) && value >= min ? value : undefined);

function savedPage() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PAGE_KEY) || 'null');
    const total = wholeNumber(saved?.total, 0);
    const totalPages = wholeNumber(saved?.totalPages, 1);
    const page = wholeNumber(saved?.page, 1);
    if (total === undefined || totalPages === undefined || page === undefined || page > totalPages) return { page: 1, total: 0, totalPages: 1 };
    return { page, total, totalPages };
  } catch { return { page: 1, total: 0, totalPages: 1 }; }
}

function savedFilter(key) {
  try { return sessionStorage.getItem(key) || ''; } catch { return ''; }
}

function savedSort() {
  try { return knownSort(sessionStorage.getItem(SORT_KEY)); } catch { return ''; }
}

function sortQuery(value) {
  if (!value) return {};
  const [sort, dir] = value.split('-');
  return { sort, dir };
}

// Product list: search, filters, sorting, paging and the type and unit choices.
export function createCatalog(context) {
  const { pageSizeKey, initialPageSize } = context;
  const lastPage = savedPage();
  const lastSearch = savedFilter(SEARCH_KEY);
  return {
    sortValue: savedSort(),
    catalogImageVersion: Date.now(),
    catalogLoaded: false,
    catalogError: '',
    productsBusy: false,
    refreshing: false,
    items: [],
    total: lastPage.total,
    totalPages: lastPage.totalPages,
    page: lastPage.page,
    pageSize: initialPageSize,
    searchInput: lastSearch,
    search: lastSearch,
    types: [],
    selectedType: savedFilter(TYPE_KEY),
    typesBusy: false,
    typesError: false,
    units: [],
    selectedUnit: savedFilter(UNIT_KEY),
    unitsBusy: false,
    unitsError: false,
    display,
    price,
    get showTypeStatus() { return this.typesBusy || this.typesError; },
    get showUnitStatus() { return this.unitsBusy || this.unitsError; },
    get showEmpty() { return !this.productsBusy && !this.catalogError && this.items.length === 0; },
    // The page numbers stay while a page loads (their buttons are disabled meanwhile), so the toolbar does not shift.
    get showPagination() { return !this.catalogError && this.total > 0; },
    get showListSpinner() { return this.productsBusy && !this.refreshing; },
    get atFirstPage() { return this.productsBusy || this.page <= 1; },
    get atLastPage() { return this.productsBusy || this.page >= this.totalPages; },
    get pageLabel() { return `หน้า ${number.format(this.page)} / ${number.format(this.totalPages)}`; },
    get resultRange() { return rowRange(this.page, this.pageSize, this.total); },
    ensureCatalog() {
      if (this.catalogLoaded) return;
      this.catalogLoaded = true;
      this.loadTypes();
      this.loadUnits();
      this.loadProducts(this.page);
    },
    // keepItems leaves the current rows and page numbers on screen until the new ones arrive (the Refresh button),
    // so the toolbar and the scroll position do not jump.
    async loadProducts(page, { keepItems = false } = {}) {
      context.requests.products?.abort();
      const controller = new AbortController();
      context.requests.products = controller;
      this.dismissToastMessage?.(this.catalogError);
      this.productsBusy = true;
      this.refreshing = keepItems;
      this.catalogError = '';
      if (!keepItems) { this.items = []; this.page = Math.min(page, Math.max(this.totalPages, 1)); }
      try {
        const data = await request('products', { query: { q: this.search, type: this.selectedType, unit: this.selectedUnit, page, pageSize: this.pageSize, ...sortQuery(this.sortValue) }, signal: controller.signal });
        if (controller.signal.aborted) return;
        Object.assign(this, data);
        try { sessionStorage.setItem(PAGE_KEY, JSON.stringify({ page: data.page, total: data.total, totalPages: data.totalPages })); } catch { /* Storage may be unavailable. */ }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error.status === 401) {
          this.clearCatalog();
          this.csrf = '';
          this.user = null;
          this.loginError = 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง';
          this.showToast?.(this.loginError, 'error', { announce: false });
          return;
        }
        this.items = [];
        this.catalogError = 'โหลดข้อมูลสินค้าไม่ได้ กรุณาลองอีกครั้ง';
        this.showToast?.(this.catalogError, 'error', { announce: false });
      } finally {
        if (context.requests.products === controller) {
          this.productsBusy = false;
          this.refreshing = false;
          context.requests.products = undefined;
        }
      }
    },
    async loadTypes() {
      this.dismissToastMessage?.('โหลดประเภทสินค้าไม่ได้ กรุณาลองอีกครั้ง');
      context.requests.types?.abort();
      const controller = new AbortController();
      context.requests.types = controller;
      this.typesBusy = true;
      this.typesError = false;
      try {
        const data = await request('product-types', { signal: controller.signal });
        if (!controller.signal.aborted) {
          this.types = data.items;
          this.dropMissingFilter('selectedType', TYPE_KEY, data.items);
        }
      } catch {
        if (!controller.signal.aborted) {
          this.typesError = true;
          this.showToast?.('โหลดประเภทสินค้าไม่ได้ กรุณาลองอีกครั้ง', 'error', { announce: false });
        }
      } finally {
        if (context.requests.types === controller) { this.typesBusy = false; context.requests.types = undefined; }
      }
    },
    // A remembered category or unit that no longer exists would filter to nothing while the box reads "All".
    // Drop it and load the list again without it.
    dropMissingFilter(field, key, choices) {
      if (!this[field] || choices.includes(this[field])) return;
      this[field] = '';
      try { sessionStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
      if (this.catalogLoaded) this.loadProducts(1);
    },
    typeChanged() {
      try { sessionStorage.setItem(TYPE_KEY, this.selectedType); } catch { /* Storage may be unavailable. */ }
      return this.loadProducts(1);
    },
    async loadUnits() {
      this.dismissToastMessage?.('โหลดหน่วยสินค้าไม่ได้ กรุณาลองอีกครั้ง');
      context.requests.units?.abort();
      const controller = new AbortController();
      context.requests.units = controller;
      this.unitsBusy = true;
      this.unitsError = false;
      try {
        const data = await request('product-units', { signal: controller.signal });
        if (!controller.signal.aborted) {
          this.units = data.items;
          this.dropMissingFilter('selectedUnit', UNIT_KEY, data.items);
        }
      } catch {
        if (!controller.signal.aborted) {
          this.unitsError = true;
          this.showToast?.('โหลดหน่วยสินค้าไม่ได้ กรุณาลองอีกครั้ง', 'error', { announce: false });
        }
      } finally {
        if (context.requests.units === controller) { this.unitsBusy = false; context.requests.units = undefined; }
      }
    },
    unitChanged() {
      try { sessionStorage.setItem(UNIT_KEY, this.selectedUnit); } catch { /* Storage may be unavailable. */ }
      return this.loadProducts(1);
    },
    changeSort(value) {
      this.sortValue = knownSort(value);
      try { sessionStorage.setItem(SORT_KEY, this.sortValue); } catch { /* Storage may be unavailable. */ }
      return this.loadProducts(1);
    },
    changePageSize(nextSize) {
      const parsed = typeof nextSize === 'number' ? nextSize : Number.parseInt(String(nextSize).trim(), 10);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 500) {
        this.showToast?.('กรุณากรอกจำนวนต่อหน้า 1–500 รายการ', 'error');
        return false;
      }
      this.dismissToastMessage?.('กรุณากรอกจำนวนต่อหน้า 1–500 รายการ');
      if (parsed === this.pageSize) return true;
      this.pageSize = parsed;
      try { sessionStorage.setItem(pageSizeKey, String(parsed)); } catch { /* Storage may be unavailable. */ }
      this.loadProducts(1);
      return true;
    },
    submitSearch() {
      this.search = this.searchInput.trim();
      try { sessionStorage.setItem(SEARCH_KEY, this.search); } catch { /* Storage may be unavailable. */ }
      return this.loadProducts(1);
    },
    // A product chosen from the suggestions: put its code in the box and search for it.
    searchFor(term) {
      this.searchInput = term;
      return this.submitSearch();
    },
    clearSearch() {
      this.searchInput = '';
      this.$refs.search.focus();
      return this.submitSearch();
    },
    previousPage() { if (!this.atFirstPage) return this.loadProducts(this.page - 1); },
    nextPage() { if (!this.atLastPage) return this.loadProducts(this.page + 1); },
    refresh() { return this.loadProducts(this.page); },
    // Up to eight products for the search box suggestions, within the chosen category and unit.
    async suggestProducts(term, signal) {
      const data = await request('products', { query: { q: term, type: this.selectedType, unit: this.selectedUnit, page: 1, pageSize: 8 }, signal });
      return { items: data.items, total: data.total };
    },
    // The Refresh button: fetch the list, the filter choices and the pictures again without reloading the page.
    // Filters, sort, page, page size and view stay as they are.
    refreshCatalog() {
      if (this.productsBusy) return undefined;
      this.catalogImageVersion = Date.now();
      this.loadTypes();
      this.loadUnits();
      return this.loadProducts(this.page, { keepItems: true });
    },
  };
}
