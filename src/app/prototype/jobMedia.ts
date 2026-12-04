/**
 * Review change: the photo and video files added to a saved New job (prototype/ownerJobs.ts keeps their names, sizes and
 * lengths). The files are too big for sessionStorage, so they're kept in this browser's IndexedDB under
 * "<job id>/<photo-n | video>". Files of jobs no longer saved (a new visit, sessionStorage cleared) are removed whenever
 * a job's files are saved. Prototype only: nothing leaves the browser.
 */
const DB = 'hc-job-media';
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

/** Saves the job's files (key → blob URL from the page), replacing what was saved for it; drops other jobs' stale files */
export async function saveJobMedia(jobId: string, files: Record<string, string>, keepJobs: string[]) {
  try {
    const blobs = await Promise.all(Object.entries(files).map(async ([k, url]) => [k, await (await fetch(url)).blob()] as const));
    const keys = ((await run('readonly', (s) => s.getAllKeys())) ?? []) as string[];
    await run('readwrite', (s) => {
      keys.filter((k) => k.startsWith(`${jobId}/`) || !keepJobs.includes(k.split('/')[0])).forEach((k) => s.delete(k));
      blobs.forEach(([k, b]) => s.put(b, `${jobId}/${k}`));
    });
  } catch {
    /* IndexedDB unavailable: the draft keeps the names only */
  }
}

/** The job's saved files as blob URLs for this page, by key */
export async function loadJobMedia(jobId: string): Promise<Record<string, string>> {
  try {
    const keys = (((await run('readonly', (s) => s.getAllKeys())) ?? []) as string[]).filter((k) => k.startsWith(`${jobId}/`));
    const out: Record<string, string> = {};
    for (const k of keys) {
      const blob = (await run('readonly', (s) => s.get(k))) as Blob | undefined;
      if (blob) out[k.slice(jobId.length + 1)] = URL.createObjectURL(blob);
    }
    return out;
  } catch {
    return {};
  }
}
