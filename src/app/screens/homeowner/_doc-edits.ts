import { deleteDocFile, moveDocFile, saveDocFile } from '../../prototype/docFiles';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { addLinkedDoc, removeLinkedDocs, updateLinkedDoc, useLinkedDocsChanged, type LinkTarget } from './_linked-docs';

/**
 * Review change: documents can be changed (Name, Type; Linked To for one added with Add Document) and deleted, from the
 * document pop-up or several at once from a table's selection bar. Kept once for the visit, so a change shows on every
 * page that lists the document (Documents, a room's and an appliance's Documents tab, the counts). A document added with
 * Add Document is changed or removed where it's kept (_linked-docs.ts), with its file; the sample documents are matched by
 * their name, as they appear under different ids on different pages. sessionStorage, prototype only. Not a screen.
 */
/** url: the document is now that web link; null: it was a link and is a file again */
type Edits = { deleted: string[]; changed: Record<string, { title?: string; tag?: string; url?: string | null }> };

const KEY = 'hc-doc-edits';
const signal = createSignal();
const load = (): Edits => loadJson<Edits>('session', KEY, { deleted: [], changed: {} });

/** What a document is known by here: an added document's id, else its (original) name */
export const docEditKey = (d: { id?: string; title: string }) => (d.id && /^doc-/.test(d.id) ? d.id : `t:${d.title.trim().toLowerCase()}`);

/** The type pill's colour */
export const docTypeTone = (tag: string) =>
  ['Receipt', 'Warranty'].includes(tag) ? 'success' : tag === 'Inspection' ? 'warning' : ['Manual', 'Invoice'].includes(tag) ? 'info' : 'neutral';

/** A list with the deleted documents taken out and the changed ones renamed or retyped; each keeps its editKey */
export function applyDocEdits<T extends { id?: string; title: string; tag: string }>(list: T[]): (T & { editKey: string; url?: string })[] {
  const { deleted, changed } = load();
  return list.flatMap((d) => {
    const editKey = (d as { editKey?: string }).editKey ?? docEditKey(d);
    if (deleted.includes(editKey)) return [];
    const ch = changed[editKey];
    return [{ ...d, ...(ch?.title ? { title: ch.title } : {}), ...(ch?.tag ? { tag: ch.tag, tone: docTypeTone(ch.tag) } : {}), ...(ch?.url ? { url: ch.url } : {}), editKey }];
  });
}

/** Whether it's deleted, and its name when you changed it */
export const docEditOf = (key: string) => {
  const e = load();
  return { deleted: e.deleted.includes(key), title: e.changed[key]?.title };
};

/** Re-renders when a document is changed or deleted (or an added one changes) */
export function useDocEditsChanged() {
  signal.useChanges();
  useLinkedDocsChanged();
}

export type DocChange = {
  title: string;
  tag: string;
  links?: LinkTarget[];
  /** A new file in its place */
  file?: File;
  /** Now a web link (null: a file again) */
  url?: string | null;
};

/**
 * Saves Edit Document. Returns the key the document goes by afterwards: a sample document given other links becomes one
 * of your own documents (kept with its links, so it shows wherever it's linked), and the sample is taken off the lists.
 */
export async function editDocument(fresh: boolean, key: string, change: DocChange, sample?: { meta: string }): Promise<string> {
  const edits = load();
  if (!key.startsWith('doc-') && change.links && sample) {
    const own = addLinkedDoc(fresh, { title: change.title, type: change.tag, size: change.url ? 'Web link' : sample.meta || 'Document', links: change.links, ...(change.url ? { url: change.url } : {}) }, 'linked today');
    edits.deleted = [...new Set([...edits.deleted, key])];
    delete edits.changed[key];
    saveJson('session', KEY, edits);
    if (change.file) await saveDocFile(own.id, change.file);
    else if (!change.url) await moveDocFile(key, own.id);
    signal.emit();
    return own.id;
  }
  const url = change.url === undefined ? edits.changed[key]?.url : change.url;
  edits.changed[key] = { title: change.title, tag: change.tag, ...(url !== undefined ? { url } : {}) };
  saveJson('session', KEY, edits);
  if (change.file) await saveDocFile(key, change.file);
  else if (change.url) await deleteDocFile(key);
  if (key.startsWith('doc-'))
    updateLinkedDoc(fresh, key, {
      title: change.title,
      type: change.tag,
      ...(change.links ? { links: change.links } : {}),
      ...(change.url ? { url: change.url, size: 'Web link' } : change.url === null || change.file ? { url: undefined } : {}),
      ...(change.file ? { size: sizeOf(change.file) } : {}),
    });
  signal.emit();
  return key;
}

const sizeOf = (f: File) => (f.size >= 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`);

export function deleteDocuments(fresh: boolean, keys: string[]) {
  const edits = load();
  edits.deleted = [...new Set([...edits.deleted, ...keys])];
  saveJson('session', KEY, edits);
  const added = keys.filter((k) => k.startsWith('doc-'));
  if (added.length) removeLinkedDocs(fresh, added);
  added.forEach((k) => void deleteDocFile(k));
  signal.emit();
}
