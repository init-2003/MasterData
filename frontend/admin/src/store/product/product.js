import { createCatalog } from './catalog.js';
import { createProductContext, DEFAULT_PAGE_SIZE } from './context.js';
import { createDetail } from './detail.js';
import { createImages } from './images.js';
import { createNotes } from './notes.js';
import { forgetSessionMemory } from '../../utils/session-memory.js';

// The product store is one object to the views; each part keeps one responsibility.
export function createProduct() {
  const context = createProductContext();
  const { imageFiles, imageInputs, clearSavedEdit, clearSavedDetail } = context;
  const root = {
    clearCatalog() {
      this.imageSlots.forEach((image) => this.cancelImage(image));
      clearSavedDetail();
      clearSavedEdit();
      context.requests.products?.abort();
      context.requests.types?.abort();
      context.requests.units?.abort();
      context.requests.images?.abort();
      context.requests.note?.abort();
      context.requests.shortNote?.abort();
      context.requests.prices?.abort();
      imageFiles.clear();
      imageInputs.clear();
      this.detailOpen = false;
      this.sidebarOpen = false;
      this.catalogLoaded = false;
      this.items = [];
      this.search = '';
      this.searchInput = '';
      this.selectedType = '';
      this.types = [];
      this.typesError = false;
      this.selectedUnit = '';
      this.units = [];
      this.unitsError = false;
      this.page = 1;
      this.total = 0;
      this.totalPages = 1;
      this.catalogError = '';
      this.sortValue = '';
      this.pageSize = DEFAULT_PAGE_SIZE;
      // Signing out or an expired session forgets everything this tab remembered, so the next
      // sign-in starts like the first one. Views that read storage when they appear reset on their own.
      forgetSessionMemory(context.draftToken);
    },
  };
  // Copy descriptors rather than values so getters stay live.
  return Object.defineProperties({}, Object.assign({}, ...[
    createCatalog(context), createDetail(context), createNotes(context), createImages(context), root,
  ].map((part) => Object.getOwnPropertyDescriptors(part))));
}
