import { homeItems, itemRooms, type HomeItem } from '../../data/sample';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { jobIconKind } from './_task-icon';
import type { ItemRow } from './_item-details';
import type { Warranty } from './_warranties';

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
/** Review change: pages showing the home's items (My Home's tab counts) redraw when one is added, changed or removed */
const itemsSignal = createSignal();
export const useItemsChanged = () => itemsSignal.useChanges();

export const loadAddedItems = (fresh: boolean): HomeItem[] => loadJson<HomeItem[]>('session', fresh ? NEW_ITEMS_KEY : DEMO_ITEMS_KEY, []);

/**
 * Review change: what the homeowner set on an item's page (C23), kept for the tab: its photo (a downsized JPEG data URL),
 * its installed date (YYYY-MM-DD; '' once cleared), and its brand and model, serial and location. They replace the
 * item's own everywhere: the date's year is its installed year (lists, ages), and the location (where) puts it in that
 * room's lists (Room detail, Connected items). Cleared for the new homeowner with their other keys (prototype/newUser.ts).
 */
/** age is the Age row's own text (C23 only; a new installed date replaces it); life is the expected life ("9–12 years") */
export type ItemExtras = {
  /** Review change: the appliance type picked in Edit (C23), e.g. Dryer; replaces the item's name everywhere */
  name?: string;
  /** Review change: the brand on its own (model then holds "<brand> <model>" for the lists) */
  brand?: string;
  /** Review change: when it was made (YYYY-MM-DD; '' once cleared) */
  manufacturedOn?: string;
  photo?: string;
  installedOn?: string;
  model?: string;
  serial?: string;
  where?: string;
  age?: string;
  life?: string;
  /** Documents added on the item's Documents tab, newest first */
  docs?: ItemRow[];
  /** Review change: warranties added on the item's Warranty tab, newest first (_warranties.ts) */
  warranties?: Warranty[];
  /** Review change: the warranty that came with the appliance was removed on its Warranty tab */
  sampleWarrantyRemoved?: boolean;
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
  // a new type renames the item in every list (and the pop-up's Previous and Next)
  if (patch.name !== undefined) itemsSignal.emit();
  return sessionStorage.getItem(key) === text;
}
const withExtras = (fresh: boolean, items: HomeItem[]): HomeItem[] => {
  const all = loadExtras(fresh);
  return items.map((i) => {
    const x = all[i.id];
    if (!x) return i;
    return {
      ...i,
      ...(x.name && { name: x.name }),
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
  const kind = homeItems.find((i) => i.name.toLowerCase() === name.toLowerCase());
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
  itemsSignal.emit();
  return item;
}

/**
 * Review change: the home systems answered Yes or No on My Home's Property tab (C95): Yes puts the system on the
 * Appliances list (Systems and appliances), where its details are added like any item's; No takes it off. Each has a
 * fixed id, so details set on its page (C23) come back if it's switched off and on again (or the change is undone).
 */
export type SystemKey = 'solar' | 'battery' | 'generator';
const SYSTEM_ITEMS: Record<SystemKey, Pick<HomeItem, 'name' | 'where' | 'life' | 'icon'>> = {
  solar: { name: 'Solar system', where: 'Roof', life: '25–30 years', icon: 'light' },
  battery: { name: 'Battery backup', where: 'Garage', life: '10–15 years', icon: 'outlet' },
  generator: { name: 'Generator', where: 'Outside', life: '20–30 years', icon: 'outlet' },
};
export const systemItemId = (key: SystemKey) => `added-system-${key}`;

/** Adds the system's item (Yes) or removes it (No); does nothing when it's already that way */
export function setSystemItem(fresh: boolean, key: SystemKey, on: boolean) {
  const id = systemItemId(key);
  const list = loadAddedItems(fresh);
  const has = list.some((i) => i.id === id);
  if (on === has) return;
  const next = on
    ? [...list, { id, ...SYSTEM_ITEMS[key], model: 'Not added', installed: 0, status: 'Add details', tone: 'info' as const, tasks: [] }]
    : list.filter((i) => i.id !== id);
  saveJson('session', fresh ? NEW_ITEMS_KEY : DEMO_ITEMS_KEY, next);
  itemsSignal.emit();
}

/**
 * Review change: the order the property's Appliances tab lists the items in (by room, A–Z; an item in more than one room
 * comes once, at its first room), for the item pop-up's Previous and Next
 */
export const listOrder = (items: HomeItem[]): string[] => [
  ...new Set(
    [...new Set(items.flatMap(placesOf))]
      .sort((a, b) => a.localeCompare(b))
      .flatMap((place) => items.filter((i) => placesOf(i).includes(place)).map((i) => i.id)),
  ),
];
