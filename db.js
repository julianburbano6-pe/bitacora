// Almacenamiento local en el teléfono (IndexedDB). Nada sale del celular.
const DB = (() => {
  let db;
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open('bitacora-obra', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('kv', { keyPath: 'k' });
      d.createObjectStore('dias', { keyPath: 'id' });
      const f = d.createObjectStore('fotos', { keyPath: 'id' });
      f.createIndex('owner', 'owner');
      d.createObjectStore('movs', { keyPath: 'id' });
    };
    r.onsuccess = () => { db = r.result; res(); };
    r.onerror = () => rej(r.error);
  });
  const req = (store, mode, fn) => new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const q = fn(t.objectStore(store));
    t.oncomplete = () => res(q ? q.result : undefined);
    t.onerror = () => rej(t.error);
  });
  return {
    open,
    put: (s, o) => req(s, 'readwrite', st => st.put(o)),
    get: (s, k) => req(s, 'readonly', st => st.get(k)),
    del: (s, k) => req(s, 'readwrite', st => st.delete(k)),
    all: s => req(s, 'readonly', st => st.getAll()),
    clear: s => req(s, 'readwrite', st => st.clear()),
    byOwner: owner => req('fotos', 'readonly', st => st.index('owner').getAll(owner)),
  };
})();
