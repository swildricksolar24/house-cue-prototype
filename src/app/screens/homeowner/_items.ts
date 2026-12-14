import { homeItems, itemRooms, type HomeItem } from '../../data/sample';
import { loadJson, saveJson } from '../../prototype/store';
import { jobIconKind } from './_task-icon';
import type { ItemRow } from './_item-details';

/**
 * Review change: items added with Add an item (C05) are kept for the tab, like the rooms (_rooms.ts), so they show on
 * Systems and appliances, their room's Room detail (C64), the room counts (C63), the Dashboard and their own page (C23).
 * The new homeowner starts with none of the sample items, only theirs (key cleared when New homeowner starts again,
 * prototype/newUser.ts); everyone else has the sample items plus the ones they add. Not a screen (the registry only picks
 * up <CODE>-<slug>.tsx files).
 */
export const NEW_ITEMS_KEY = 'hc-new-owner-items';
const DEMO_ITEMS_KEY = 'hc-owner-items';

/** The items this homeowner added (new homeowner or the sample homeowner) */
export const loadAddedItems = (fresh: boolean): HomeItem[] => loadJson<HomeItem[]>('session', fresh ? NEW_ITEMS_KEY : DEMO_ITEMS_KEY, []);

/**
 * Review change: what the homeowner set on an item's page (C23), kept for the tab: its photo (a downsized JPEG data URL),
 * its installed date (YYYY-MM-DD; '' once cleared), and its brand and model, serial and location. They replace the
 * item's own everywhere: the date's year is its installed year (lists, ages), and the location (where) puts it in that
 * room's lists (Room detail, Connected items). Cleared for the new homeowner with their other keys (prototype/newUser.ts).
 */
/** age is the Age row's own text (C23 only; a new installed date replaces it); life is the expected life ("9–12 years") */
export type ItemExtras = {
  photo?: string;
  installedOn?: string;
  model?: string;
  serial?: string;
  where?: string;
  age?: string;
  life?: string;
  /** Documents added on the item's Documents tab, newest first */
  docs?: ItemRow[];
};
export const NEW_EXTRAS_KEY = 'hc-new-owner-item-extras';
const DEMO_EXTRAS_KEY = 'hc-owner-item-extras';
const loadExtras = (fresh: boolean) => loadJson<Record<string, ItemExtras>>('session', fresh ? NEW_EXTRAS_KEY : DEMO_EXTRAS_KEY, {});
export const loadItemExtras = (fresh: boolean, id: string): ItemExtras => loadExtras(fresh)[id] ?? {};
/** Saves part of an item's extras; false when it couldn't be kept (e.g. the photo is too big for the tab's storage) */
export function saveItemExtras(fresh: boolean, id: string, patch: ItemExtras): boolean {
  const all = loadExtras(fresh);
  const next = { ...all, [id]: { ...all[id], ...patch } };
  const key = fresh ? NEW_EXTRAS_KEY : DEMO_EXTRAS_KEY;
  const text = JSON.stringify(next);
  saveJson('session', key, next);
  return sessionStorage.getItem(key) === text;
}
const withExtras = (fresh: boolean, items: HomeItem[]): HomeItem[] => {
  const all = loadExtras(fresh);
  return items.map((i) => {
    const x = all[i.id];
    if (!x) return i;
    return {
      ...i,
      ...(x.installedOn !== undefined && { installed: x.installedOn ? Number(x.installedOn.slice(0, 4)) : 0 }),
      ...(x.model !== undefined && { model: x.model }),
      ...(x.serial !== undefined && { serial: x.serial }),
      ...(x.where !== undefined && { where: x.where }),
      ...(x.life !== undefined && { life: x.life }),
    };
  });
};

/** All the home's items: the sample items (not for the new homeowner) and the added ones, with any installed date set */
export const homeItemsFor = (fresh: boolean): HomeItem[] => withExtras(fresh, [...(fresh ? [] : homeItems), ...loadAddedItems(fresh)]);

/** The item with this id (sample or added), else the first sample item */
export const findItem = (id: string | null | undefined, fresh: boolean): HomeItem =>
  homeItemsFor(fresh).find((i) => i.id === id) ?? homeItems[0];

/** Was this item added in the prototype (not one of the sample items)? */
export const isAddedItem = (i: HomeItem) => i.id.startsWith('added-');

/** The places an item belongs to: the sample rooms / Outside / Whole home it matches, else its own place (a room the
 * homeowner added, e.g. Sunroom) */
export const placesOf = (i: HomeItem): string[] => {
  const rooms = itemRooms(i);
  return rooms.length ? rooms : [i.where];
};

/**
 * Adds an item from the Add an item form. `installed` is 0 when it isn't known (shown as "Not added"). Its expected life
 * and icon come from a sample item of the same kind when there is one (the Care Library).
 */
export function addItem(
  fresh: boolean,
  { name, brand, model, serial, room, installed = 0 }: { name: string; brand: string; model: string; serial?: string; room: string; installed?: number },
): HomeItem {
  const kind = homeItems.find((i) => i.name === name);
  const list = loadAddedItems(fresh);
  const item: HomeItem = {
    id: `added-${Date.now()}-${list.length + 1}`,
    name,
    model: [brand, model].filter((s) => s && s !== 'Other').join(' ') || 'Not added',
    where: room || 'Whole home',
    installed,
    serial: serial?.trim() || undefined,
    life: kind?.life ?? 'Not known',
    status: 'Added',
    tone: 'success',
    icon: kind?.icon ?? jobIconKind(name),
    tasks: [],
  };
  saveJson('session', fresh ? NEW_ITEMS_KEY : DEMO_ITEMS_KEY, [...list, item]);
  return item;
}
