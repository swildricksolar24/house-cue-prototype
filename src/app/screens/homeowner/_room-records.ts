import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import type { HomeItem } from '../../data/sample';
import { getOwnerJobs, type OwnerJob } from '../../prototype/ownerJobs';
import { itemDetails } from './_item-details';
import { isAddedItem, loadItemExtras } from './_items';
import { savedItemTasks } from './_saved-tasks';
import { roomMaterialTasks } from './_material-tasks';
import type { TaskIconKind } from './_task-icon';
import type { HistoryKind } from './_item-details';
import { roomNames, type Room } from './_rooms';
import { asDocRow, docsLinkedToRoom, linkedLabel } from './_linked-docs';
import { applyDocEdits } from './_doc-edits';

/**
 * Review change: what a room's page (C64) lists besides its materials: the documents and jobs of the room, gathered
 * from its appliances (each item's documents and the jobs in its history, _item-details.ts, plus what was added on the
 * item's page) and from the room itself (documents added on the room's Documents tab, jobs asked for in this room or
 * linked to it).
 */

/** A document on the room's Documents tab; `itemId` when it belongs to one of the room's appliances (it opens that item) */
export type RoomDocRow = { key: string; title: string; meta: string; tag: string; tone: TaskRowTagTone; for: string; itemId?: string; /** A document added with Add Document: its id (its kept file) */ id?: string; /** Review change: what changes and deletions know it by (_doc-edits.ts) */ editKey?: string };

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
  // Review change: less the deleted documents, with the changed ones renamed or retyped (_doc-edits.ts)
  return applyDocEdits([...linked, ...own, ...ofItems]).map((d) => ({ ...d, tone: d.tone as TaskRowTagTone }));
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
    .filter((j) => roomNames(room).includes(j.room) || (j.item && names.includes(j.item.toLowerCase())) || j.links?.some((l) => l.kind === 'Room' && l.id === room.id))
    .map<RoomJobRow>((j) => ({ key: j.id, open: true, job: j, for: (names.includes((j.item ?? '').toLowerCase()) && j.item) || room.name }));
  const past = items.flatMap((i) =>
    (itemDetails[i.id]?.history ?? [])
      .filter((h) => h.kind === 'Project')
      .map<RoomJobRow>((h) => ({ key: `${i.id}-${h.title}-${h.date}`, open: false, title: h.title, date: h.date, by: h.by, cost: h.cost, for: i.name, itemId: i.id })),
  );
  // Newest first
  past.sort((a, b) => (a.open || b.open ? 0 : Date.parse(b.date) - Date.parse(a.date)));
  return [...open, ...past];
}

/**
 * Review change: a room's Upcoming and History tabs (were one Projects tab), the same as an appliance's pop-up:
 * Upcoming is the room's open projects, then the upkeep due for its appliances (from the plan); History is everything
 * done on its appliances (projects, tasks and check-ups), newest first.
 */
export type RoomUpcomingRow =
  | { key: string; kind: 'project'; job: OwnerJob; for: string }
  | { key: string; kind: 'task'; title: string; when: string; tag: string; for: string; item: HomeItem; taskId?: string }
  | { key: string; kind: 'material'; title: string; when: string; tag: string; for: string; taskId: string; overdue: boolean; icon: TaskIconKind };

export function roomUpcoming(room: Room, items: HomeItem[], fresh: boolean): RoomUpcomingRow[] {
  const projects = roomJobs(room, items).flatMap<RoomUpcomingRow>((j) => (j.open ? [{ key: j.key, kind: 'project', job: j.job, for: j.for }] : []));
  const saved = savedItemTasks(fresh);
  const tasks = items.flatMap<RoomUpcomingRow>((i) =>
    isAddedItem(i)
      ? saved
          .filter((s) => s.item.id === i.id)
          .map((s) => ({ key: s.id, kind: 'task', title: s.detail.title, when: s.detail.due.split(' · ')[0], tag: s.detail.kind, for: i.name, item: i, taskId: s.id }))
      : fresh
        ? []
        : (i.tasks ?? []).map((t) => ({ key: `${i.id}-${t.title}`, kind: 'task', title: t.title, when: t.meta.replace(/^Due /, ''), tag: t.tag, for: i.name, item: i })),
  );
  // Review change: the room's material upkeep (_material-tasks.ts), from its Materials tab
  const materials = roomMaterialTasks(room, fresh).map<RoomUpcomingRow>((t) => ({
    key: t.id,
    kind: 'material',
    title: t.detail.title,
    when: t.detail.due.split(' · ')[0],
    tag: t.overdue ? 'Overdue' : t.detail.kind,
    for: t.part,
    taskId: t.id,
    overdue: t.overdue,
    icon: t.icon,
  }));
  // Upkeep in the order it's due (overdue first, then month by month), after the open projects
  const order = (u: RoomUpcomingRow) => (u.kind === 'project' ? -1 : /^Overdue/.test(u.when) ? 0 : 1 + MONTH_ORDER.indexOf(u.when.slice(0, 3)));
  return [...projects, ...[...tasks, ...materials].sort((a, b) => order(a) - order(b))];
}

/** The plan's months in order (November to April), for sorting upkeep by when it's due */
const MONTH_ORDER = ['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];

export type RoomHistoryRow = { key: string; title: string; date: string; note?: string; by: string; cost?: string; kind: HistoryKind; for: string; itemId: string };

export function roomHistory(items: HomeItem[]): RoomHistoryRow[] {
  return items
    .flatMap((i) => (itemDetails[i.id]?.history ?? []).map((h) => ({ key: `${i.id}-${h.title}-${h.date}`, ...h, for: i.name, itemId: i.id })))
    // "Today · on site" and other words that aren't a date count as newest
    .sort((a, b) => (Date.parse(b.date) || Infinity) - (Date.parse(a.date) || Infinity) || 0);
}
