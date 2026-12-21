/**
 * Review change: the files added with Add Document (_c24-add-document.tsx), so the document pop-up
 * (_document-dialog.tsx) can show, read and download the file itself. _linked-docs.ts keeps the document's details;
 * the file is too big for sessionStorage, so it's kept in this browser's IndexedDB under the document's id (its own
 * database: prototype/jobMedia.ts clears keys it doesn't know). Prototype only: nothing leaves the browser.
 */
const DB = 'hc-doc-files';
const STORE = 'files';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req ? req.result : undefined);
    };
    tx.onerror = () => reject(tx.error);
  });
}

/** Keeps the document's file */
export async function saveDocFile(docId: string, file: File) {
  try {
    await run('readwrite', (s) => {
      s.put(file, docId);
    });
  } catch {
    /* IndexedDB unavailable: the document keeps its name and size only */
  }
}

/** Review change: keeps a document's file under another id (a sample document relinked becomes one of yours) */
export async function moveDocFile(from: string, to: string) {
  try {
    const file = (await run('readonly', (s) => s.get(from))) as File | Blob | undefined;
    if (!file) return;
    await run('readwrite', (s) => {
      s.put(file, to);
    });
    await deleteDocFile(from);
  } catch {
    /* IndexedDB unavailable */
  }
}

/** Review change: drops the document's file (Delete) */
export async function deleteDocFile(docId: string) {
  try {
    await run('readwrite', (s) => {
      s.delete(docId);
    });
  } catch {
    /* IndexedDB unavailable: nothing was kept */
  }
}

/** The document's file, if it was kept: a blob URL for this page, its type and name */
export async function loadDocFile(docId: string): Promise<{ url: string; type: string; name: string } | null> {
  try {
    const file = (await run('readonly', (s) => s.get(docId))) as File | Blob | undefined;
    if (!file) return null;
    return { url: URL.createObjectURL(file), type: file.type, name: 'name' in file ? file.name : docId };
  } catch {
    return null;
  }
}
