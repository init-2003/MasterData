const databaseName = 'sptc-image-drafts';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(mode, operation) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('drafts', mode);
    const request = operation(transaction.objectStore('drafts'));
    transaction.oncomplete = () => { database.close(); resolve(request.result); };
    transaction.onerror = () => { database.close(); reject(transaction.error); };
    transaction.onabort = () => { database.close(); reject(transaction.error); };
  });
}

export const imageDrafts = {
  get: (key) => transact('readonly', (store) => store.get(key)),
  put: (key, value) => transact('readwrite', (store) => store.put(value, key)),
  remove: (key) => transact('readwrite', (store) => store.delete(key)),
  // Every tab shares this database, so callers pass a prefix that only their own tab uses.
  removePrefix: (prefix) => transact('readwrite', (store) => {
    const keys = store.getAllKeys();
    keys.onsuccess = () => keys.result.filter((key) => typeof key === 'string' && key.startsWith(prefix)).forEach((key) => store.delete(key));
    return keys;
  }),
};
