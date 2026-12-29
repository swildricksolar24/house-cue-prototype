import { getOwnerJobs } from '../../prototype/ownerJobs';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { itemDetails } from './_item-details';
import { homeItemsFor } from './_items';
import { loadRooms } from './_rooms';

/**
 * Review change: a document added with Add Document can be linked to any number of the property's rooms, appliances and
 * jobs. It is kept once, with its links, and shows wherever it's linked: each linked room's Documents tab (also when
 * linked to one of the room's appliances or jobs), each linked appliance's Documents tab (also through one of its jobs)
 * and the property's Documents list. With no links it's for the whole home. sessionStorage, prototype only; the new
 * homeowner's are cleared with the rest of their data (prototype/newUser.ts). Not a screen.
 */

/** Review change: 'task' too, for a conversation linked to a task (Messages) */
export type LinkKind = 'room' | 'item' | 'job' | 'task';
/** One link: a room (its id), an appliance (its id) or a job (an open one's id, or past:<item id>:<title>) */
export type LinkTarget = {
  kind: LinkKind;
  id: string;
  label: string;
  /** A job's appliance and room, to show the document on their pages too */
  itemId?: string;
  room?: string;
};
export type LinkOption = LinkTarget & { sub?: string };
export type LinkGroup = { group: string; options: LinkOption[] };

export type LinkedDoc = {
  id: string;
  title: string;
  type: string;
  /** The file's size, "Web link" for a link, or the line a relinked sample document had */
  size: string;
  added: string;
  links: LinkTarget[];
  /** Review change: a document that's a web link (Add Document's Add Link) */
  url?: string;
};

export const NEW_LINKED_DOCS_KEY = 'hc-new-owner-linked-docs';
const DEMO_LINKED_DOCS_KEY = 'hc-owner-linked-docs';
const signal = createSignal();
export const useLinkedDocsChanged = () => signal.useChanges();

export const linkKey = (l: Pick<LinkTarget, 'kind' | 'id'>) => `${l.kind}:${l.id}`;

export const loadLinkedDocs = (fresh: boolean): LinkedDoc[] => loadJson<LinkedDoc[]>('session', fresh ? NEW_LINKED_DOCS_KEY : DEMO_LINKED_DOCS_KEY, []);

export function addLinkedDoc(fresh: boolean, doc: Omit<LinkedDoc, 'id' | 'added'>, added = 'added today'): LinkedDoc {
  // Several added at once (email import) each get their own id
  let at = Date.now();
  while (loadLinkedDocs(fresh).some((d) => d.id === `doc-${at.toString(36)}`)) at += 1;
  const saved: LinkedDoc = { ...doc, id: `doc-${at.toString(36)}`, added };
  saveJson('session', fresh ? NEW_LINKED_DOCS_KEY : DEMO_LINKED_DOCS_KEY, [saved, ...loadLinkedDocs(fresh)]);
  signal.emit();
  return saved;
}

/** Review change: changes a document added with Add Document (its name, type or links; _doc-edits.ts) */
export function updateLinkedDoc(fresh: boolean, id: string, patch: Partial<Pick<LinkedDoc, 'title' | 'type' | 'links' | 'url' | 'size'>>) {
  saveJson('session', fresh ? NEW_LINKED_DOCS_KEY : DEMO_LINKED_DOCS_KEY, loadLinkedDocs(fresh).map((d) => (d.id === id ? { ...d, ...patch } : d)));
  signal.emit();
}

/** Review change: takes documents added with Add Document away (Delete; _doc-edits.ts) */
export function removeLinkedDocs(fresh: boolean, ids: string[]) {
  saveJson('session', fresh ? NEW_LINKED_DOCS_KEY : DEMO_LINKED_DOCS_KEY, loadLinkedDocs(fresh).filter((d) => !ids.includes(d.id)));
  signal.emit();
}

/** What a document is for, in a list's For column: "Kitchen, Dishwasher", or Whole Home */
export const linkedLabel = (links: LinkTarget[]) => (links.length ? links.map((l) => l.label).join(', ') : 'Whole Home');

/** Everything a document can be linked to: the property's rooms, appliances and jobs (open ones, then past ones) */
export function linkGroups(fresh: boolean): LinkGroup[] {
  const items = homeItemsFor(fresh);
  const itemByName = (name: string) => items.find((i) => i.name.toLowerCase() === name.toLowerCase());
  const open = getOwnerJobs().map<LinkOption>((j) => ({
    kind: 'job',
    id: j.id,
    label: j.title,
    sub: [j.item || j.room, j.stage === 'booked' ? 'open' : j.stage === 'draft' ? 'draft' : 'getting quotes'].filter(Boolean).join(' · '),
    itemId: j.item ? itemByName(j.item)?.id : undefined,
    room: j.room || undefined,
  }));
  const past = items.flatMap((i) =>
    (itemDetails[i.id]?.history ?? [])
      .filter((h) => h.kind === 'Project')
      .map<LinkOption>((h) => ({ kind: 'job', id: `past:${i.id}:${h.title}`, label: h.title, sub: `${i.name} · ${h.date}`, itemId: i.id })),
  );
  return [
    { group: 'Rooms', options: loadRooms(fresh).map((r) => ({ kind: 'room', id: r.id, label: r.name, sub: r.type && r.type !== r.name ? r.type : undefined })) },
    { group: 'Appliances', options: items.map((i) => ({ kind: 'item', id: i.id, label: i.name, sub: i.where })) },
    { group: 'Projects', options: [...open, ...past] },
  ];
}
