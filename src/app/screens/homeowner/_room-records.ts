import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import type { HomeItem } from '../../data/sample';
import { getOwnerJobs, type OwnerJob } from '../../prototype/ownerJobs';
import { itemDetails } from './_item-details';
import { loadItemExtras } from './_items';
import type { Room } from './_rooms';
import { asDocRow, docsLinkedToRoom, linkedLabel } from './_linked-docs';

/**
 * Review change: what a room's page (C64) lists besides its materials: the documents and jobs of the room, gathered
 * from its appliances (each item's documents and the jobs in its history, _item-details.ts, plus what was added on the
 * item's page) and from the room itself (documents added on the room's Documents tab, jobs asked for in this room).
 */

/** A document on the room's Documents tab; `itemId` when it belongs to one of the room's appliances (it opens that item) */
export type RoomDocRow = { key: string; title: string; meta: string; tag: string; tone: TaskRowTagTone; for: string; itemId?: string };

export const docTone = (type: string): TaskRowTagTone =>
  ['Receipt', 'Warranty'].includes(type) ? 'success' : type === 'Inspection' ? 'warning' : 'info';

export function roomDocs(room: Room, items: HomeItem[], fresh: boolean): RoomDocRow[] {
  const own = (room.docs ?? []).map<RoomDocRow>((d, n) => ({ key: `room-${n}-${d.title}`, ...d }));
  const ofItems = items.flatMap((i) =>
    [...(loadItemExtras(fresh, i.id).docs ?? []), ...(itemDetails[i.id]?.documents ?? [])].map<RoomDocRow>((d, n) => ({
      key: `${i.id}-${n}-${d.title}`,
      title: d.title,
      meta: d.meta,
      tag: d.tag,
      tone: d.tone,
      for: i.name,
      itemId: i.id,
    })),
  );
  // Review change: and the documents linked to the room, one of its appliances or one of its jobs with Add Document's
  // Link To (_linked-docs.ts), newest first; one linked to an appliance here opens that appliance
  const ids = items.map((i) => i.id);
  const linked = docsLinkedToRoom(fresh, room, items).map<RoomDocRow>((d) => ({
    key: `linked-${d.id}`,
    ...asDocRow(d),
    for: linkedLabel(d.links),
    itemId: d.links.map((l) => (l.kind === 'item' ? l.id : l.itemId)).find((id) => !!id && ids.includes(id)),
  }));
  return [...linked, ...own, ...ofItems];
}

/**
 * A job on the room's Jobs tab: an open one (asked for on New job, in this room or for one of its appliances: it opens
 * where My jobs opens it) or a past one (a job in an appliance's history: it opens the item, on its History tab)
 */
export type RoomJobRow =
  | { key: string; open: true; job: OwnerJob; for: string }
  | { key: string; open: false; title: string; date: string; by: string; cost?: string; for: string; itemId: string };

export function roomJobs(room: Room, items: HomeItem[]): RoomJobRow[] {
  const names = items.map((i) => i.name.toLowerCase());
  const open = getOwnerJobs()
    .filter((j) => j.room === room.name || (j.item && names.includes(j.item.toLowerCase())))
    .map<RoomJobRow>((j) => ({ key: j.id, open: true, job: j, for: j.item || room.name }));
  const past = items.flatMap((i) =>
    (itemDetails[i.id]?.history ?? [])
      .filter((h) => h.kind === 'Job')
      .map<RoomJobRow>((h) => ({ key: `${i.id}-${h.title}-${h.date}`, open: false, title: h.title, date: h.date, by: h.by, cost: h.cost, for: i.name, itemId: i.id })),
  );
  // Newest first
  past.sort((a, b) => (a.open || b.open ? 0 : Date.parse(b.date) - Date.parse(a.date)));
  return [...open, ...past];
}

/** Review change: how many jobs the property has (its page's summary line, C95): open ones, then past ones on its items */
export const homeJobCount = (items: HomeItem[]) =>
  getOwnerJobs().length + items.reduce((n, i) => n + (itemDetails[i.id]?.history ?? []).filter((h) => h.kind === 'Job').length, 0);
