import type { HomeItem } from '../../data/sample';
import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { homeItemsFor, placesOf } from './_items';
import { loadJson, saveJson } from '../../prototype/store';

/**
 * Review change: the home's rooms (C63 Rooms and materials), kept for the tab so rooms added or edited stay after you
 * leave the page, and the Dashboard's Rooms and materials tile counts them. Not a screen (the registry only picks up
 * <CODE>-<slug>.tsx files).
 * The new homeowner starts with none (key cleared when New homeowner starts again, prototype/newUser.ts); everyone else
 * starts with the sample rooms.
 * Review change: a room is added with its type, a name and its level (which floor of the house it's on); its size and
 * materials (flooring, paint, counters…) are filled in later on its Room detail page (C64), by hand or from a photo.
 * `floor` (the flooring) became materials.flooring; rooms saved before that are read with it moved across.
 */
export type RoomMaterials = Partial<Record<MaterialKey, string>>;
export type Room = {
  id: string;
  /** Review change: what's shown as the room's title: its own name when one is given, else its type */
  name: string;
  /** Review change: what kind of room it is (Kitchen, Bathroom…); none for an Other room, which goes by its name */
  type?: string;
  /** Review change: names the room went by before it was renamed, so its appliances, documents and projects (filed
   * under the room's name) stay with it */
  was?: string[];
  /** No longer asked or shown (Level was removed); kept for rooms saved with one */
  level: string;
  items: number;
  materials: RoomMaterials;
  /** Materials filled in from a photo and not yet changed by hand (shown with a "From photo" tag) */
  fromPhoto?: MaterialKey[];
  /** Review change: documents added on the room's Documents tab (not tied to one of its appliances), newest first */
  docs?: RoomDoc[];
};
/** A document kept on a room: what it's for (the room, or what Linked to named) with the ItemRow fields */
export type RoomDoc = { title: string; meta: string; tag: string; tone: TaskRowTagTone; for: string };

/** Review change: the room types in Add a Room and Edit (Room Type); Other asks for the room's name */
export const ROOM_TYPES = [
  'Bedroom', 'Primary bedroom', 'Bathroom', 'Half bath', 'Kitchen', 'Living room', 'Dining room', 'Family room', 'Office',
  'Laundry room', 'Hallway', 'Entryway', 'Garage', 'Basement', 'Attic', 'Patio', 'Other',
];

/** A room's type, or its name for an Other room (or one saved before types): what its materials and icon go by */
export const roomType = (r: Room) => r.type ?? r.name;

/** The room's own name, when it has one apart from its type (the Room Name field) */
export const roomOwnName = (r: Room) => (r.type ? (r.name !== r.type ? r.name : '') : r.name);

/** Every name the room has gone by, newest first */
export const roomNames = (r: Room) => [r.name, ...(r.was ?? []).filter((n) => n !== r.name)];

/** The room with a new title, remembering the old one */
export const renamedRoom = (r: Room, name: string): Room =>
  name === r.name ? r : { ...r, name, was: [r.name, ...(r.was ?? [])].filter((n, i, all) => n !== name && all.indexOf(n) === i) };

/** Which level of the house a room is on: pros plan for stairs, and a leak upstairs points at the room below */
export const LEVELS = ['Basement', 'Ground floor', 'Upper floor'];

export type MaterialKey =
  | 'size' | 'flooring' | 'floorSize' | 'floorInstalled' | 'floorCare' | 'walls' | 'wallsPainted' | 'ceiling' | 'windows'
  | 'windowsInstalled' | 'countertops' | 'countertopCare' | 'backsplash' | 'cabinets' | 'tubShower' | 'tubShowerCaulked';

export type MaterialField = {
  key: MaterialKey;
  label: string;
  /** A dropdown (A–Z, Other last, which asks for the name); without options it's a text box */
  options?: string[];
  /** Review change: a date, chosen on a calendar (kept as "Mar 1, 2019"; older "Mar 2019" or "2019" still reads) */
  date?: boolean;
  placeholder?: string;
};

const az = (list: string[]) => [...list.sort((a, b) => a.localeCompare(b)), 'Other'];

export const MATERIAL_FIELDS: Record<MaterialKey, MaterialField> = {
  size: { key: 'size', label: 'Size', placeholder: 'e.g. 12 × 14 ft' },
  flooring: {
    key: 'flooring',
    label: 'Flooring',
    options: az(['Carpet', 'Ceramic tile', 'Concrete', 'Engineered wood', 'Epoxy', 'Hardwood', 'Laminate', 'Natural stone', 'Pavers', 'Porcelain tile', 'Vinyl plank']),
  },
  // Review change: Flooring Details split into the floor's size and when it was put in
  floorSize: { key: 'floorSize', label: 'Floor Size', placeholder: 'e.g. 168 sq ft' },
  floorInstalled: { key: 'floorInstalled', label: 'Install Date', date: true },
  // Review change: the dates the room's upkeep is planned from (_material-tasks.ts): when the floor was last sealed,
  // refinished or deep cleaned, the walls painted, the windows put in, the counters sealed and the tub recaulked. Each
  // shows only for a material that needs it; the label follows the material (see materialsFor)
  floorCare: { key: 'floorCare', label: 'Last Sealed', date: true },
  wallsPainted: { key: 'wallsPainted', label: 'Last Painted', date: true },
  windowsInstalled: { key: 'windowsInstalled', label: 'Windows Installed', date: true },
  countertopCare: { key: 'countertopCare', label: 'Counters Last Sealed', date: true },
  tubShowerCaulked: { key: 'tubShowerCaulked', label: 'Last Recaulked', date: true },
  walls: { key: 'walls', label: 'Wall Paint', placeholder: 'Colour, code and sheen, e.g. Swiss Coffee · eggshell' },
  ceiling: { key: 'ceiling', label: 'Ceiling', options: az(['Beamed', 'Flat', 'Popcorn', 'Textured', 'Vaulted']) },
  windows: { key: 'windows', label: 'Windows', options: ['Dual-pane vinyl', 'Fiberglass', 'Single-pane aluminum', 'Wood', 'None', 'Other'] },
  countertops: { key: 'countertops', label: 'Countertops', options: az(['Butcher block', 'Granite', 'Laminate', 'Marble', 'Quartz', 'Solid surface', 'Tile']) },
  backsplash: { key: 'backsplash', label: 'Backsplash', placeholder: 'e.g. White subway tile' },
  cabinets: { key: 'cabinets', label: 'Cabinets', placeholder: 'Style and finish, e.g. Shaker, painted' },
  tubShower: { key: 'tubShower', label: 'Tub and Shower', options: az(['Acrylic', 'Cultured marble', 'Fiberglass', 'Natural stone', 'Tile']) },
};

const has = (name: string, ...words: string[]) => words.some((w) => name.toLowerCase().includes(w));

/**
 * The materials asked for a room, from its name: every room has size, flooring, wall paint, ceiling and windows;
 * kitchens add countertops, backsplash and cabinets; bathrooms add countertops, cabinets and the tub and shower (not a
 * half bath); laundry rooms add countertops and cabinets. A garage, patio or attic skips what it doesn't have.
 */
export function materialsFor(name: string, materials: RoomMaterials = {}): MaterialField[] {
  const keys: MaterialKey[] = ['size', 'flooring', 'floorSize', 'floorInstalled'];
  // Review change: the upkeep dates, each only once the material that needs it is filled in (see the MATERIAL_FIELDS note)
  const floorCare = floorCareLabel(materials.flooring);
  if (floorCare) keys.push('floorCare');
  const outside = has(name, 'patio', 'porch', 'deck');
  if (!outside) keys.push('walls');
  if (!outside && materials.walls) keys.push('wallsPainted');
  if (!outside && !has(name, 'garage', 'attic')) keys.push('ceiling', 'windows');
  if (!outside && !has(name, 'garage', 'attic') && materials.windows && materials.windows !== 'None') keys.push('windowsInstalled');
  const counterCare = counterCareLabel(materials.countertops);
  if (has(name, 'kitchen')) keys.push('countertops', ...(counterCare ? (['countertopCare'] as MaterialKey[]) : []), 'backsplash', 'cabinets');
  else if (has(name, 'bath'))
    keys.push('countertops', ...(counterCare ? (['countertopCare'] as MaterialKey[]) : []), 'cabinets', ...(has(name, 'half') ? [] : (['tubShower'] as MaterialKey[])), ...(!has(name, 'half') && materials.tubShower ? (['tubShowerCaulked'] as MaterialKey[]) : []));
  else if (has(name, 'laundry')) keys.push('countertops', ...(counterCare ? (['countertopCare'] as MaterialKey[]) : []), 'cabinets');
  return keys.map((k) => (k === 'floorCare' ? { ...MATERIAL_FIELDS[k], label: floorCare! } : k === 'countertopCare' ? { ...MATERIAL_FIELDS[k], label: counterCare! } : MATERIAL_FIELDS[k]));
}

/** What a floor's upkeep is called (its field's label), or none for a floor that needs none (vinyl, laminate) */
export function floorCareLabel(flooring?: string) {
  if (!flooring) return null;
  if (flooring === 'Carpet') return 'Last Deep Cleaned';
  if (['Hardwood', 'Engineered wood', 'Epoxy'].includes(flooring)) return 'Last Refinished';
  if (['Ceramic tile', 'Porcelain tile', 'Natural stone', 'Concrete', 'Pavers'].includes(flooring)) return 'Last Sealed';
  return null;
}

/** Stone and wood counters need sealing or oiling; the rest need none */
export function counterCareLabel(countertops?: string) {
  if (countertops === 'Granite' || countertops === 'Marble') return 'Counters Last Sealed';
  if (countertops === 'Butcher block') return 'Counters Last Oiled';
  return null;
}

export const SAMPLE_ROOMS: Room[] = [
  {
    id: 'kitchen',
    name: 'Kitchen',
    type: 'Kitchen',
    level: 'Ground floor',
    items: 6,
    materials: {
      size: '12 × 14 ft',
      flooring: 'Porcelain tile',
      floorSize: '168 sq ft',
      floorInstalled: '2019',
      floorCare: 'Dec 2025',
      walls: 'Swiss Coffee · eggshell',
      wallsPainted: 'Jun 2022',
      ceiling: 'Flat',
      windows: 'Dual-pane vinyl',
      windowsInstalled: 'Mar 2019',
      countertops: 'Quartz',
      cabinets: 'Shaker, painted',
    },
  },
  { id: 'living', name: 'Living room', type: 'Living room', level: 'Ground floor', items: 2, materials: { flooring: 'Hardwood', floorInstalled: '2016', floorCare: 'Jan 2023' } },
  { id: 'primary', name: 'Primary bedroom', type: 'Primary bedroom', level: 'Ground floor', items: 1, materials: { flooring: 'Carpet', floorCare: 'Feb 2026' } },
  { id: 'hall-bath', name: 'Hall bath', type: 'Bathroom', level: 'Ground floor', items: 3, materials: { flooring: 'Ceramic tile', tubShower: 'Tile', tubShowerCaulked: 'Oct 2025' } },
  { id: 'garage', name: 'Garage', type: 'Garage', level: 'Ground floor', items: 4, materials: { flooring: 'Concrete' } },
];

export const NEW_ROOMS_KEY = 'hc-new-owner-rooms';
const DEMO_ROOMS_KEY = 'hc-owner-rooms';

/**
 * A room saved before levels and materials: its floor becomes its flooring, level not known yet. Review change: one saved
 * with Flooring Details keeps the year from it as the Install Date
 */
type OldRoom = Partial<Room> & { floor?: string };
const upgradeMaterials = (m: RoomMaterials & { flooringDetail?: string }): RoomMaterials => {
  const { flooringDetail, ...rest } = m;
  const year = flooringDetail?.match(/\b(19|20)\d{2}\b/)?.[0];
  return year && !rest.floorInstalled ? { ...rest, floorInstalled: year } : rest;
};
const upgrade = (r: OldRoom): Room => ({
  id: r.id ?? '',
  name: r.name ?? '',
  level: r.level ?? '',
  items: r.items ?? 0,
  materials: upgradeMaterials(r.materials ?? (r.floor ? { flooring: r.floor } : {})),
  fromPhoto: r.fromPhoto,
  docs: r.docs,
  type: r.type,
  was: r.was,
});

/** The rooms for the new homeowner (fresh) or the sample homeowner */
export const loadRooms = (fresh: boolean): Room[] =>
  loadJson<OldRoom[]>('session', fresh ? NEW_ROOMS_KEY : DEMO_ROOMS_KEY, fresh ? [] : SAMPLE_ROOMS).map(upgrade);

export const saveRooms = (fresh: boolean, rooms: Room[]) => saveJson('session', fresh ? NEW_ROOMS_KEY : DEMO_ROOMS_KEY, rooms);

/** Review change: change one room (its materials from Room detail) and keep it */
export const updateRoom = (fresh: boolean, id: string, change: (r: Room) => Room) => {
  const rooms = loadRooms(fresh).map((r) => (r.id === id ? change(r) : r));
  saveRooms(fresh, rooms);
  return rooms.find((r) => r.id === id);
};

/**
 * What "Add from a photo" reads from a room photo in the prototype (no real reading): likely materials for its type,
 * as the agent would suggest them for the homeowner to check
 */
export function materialsFromPhoto(name: string): RoomMaterials {
  const guess: RoomMaterials = { flooring: 'Vinyl plank', walls: 'Off-white · eggshell', ceiling: 'Flat', windows: 'Dual-pane vinyl' };
  if (has(name, 'kitchen')) Object.assign(guess, { flooring: 'Porcelain tile', countertops: 'Granite', backsplash: 'White subway tile', cabinets: 'Shaker, white' });
  else if (has(name, 'bath')) Object.assign(guess, { flooring: 'Ceramic tile', countertops: 'Cultured marble', cabinets: 'Flat-panel vanity, white', tubShower: 'Tile' });
  else if (has(name, 'laundry')) Object.assign(guess, { flooring: 'Ceramic tile', countertops: 'Laminate', cabinets: 'Flat-panel, white' });
  else if (has(name, 'bedroom', 'office', 'living', 'family')) guess.flooring = 'Carpet';
  else if (has(name, 'garage')) Object.assign(guess, { flooring: 'Concrete', walls: 'Flat white' });
  else if (has(name, 'patio', 'porch', 'deck')) guess.flooring = 'Pavers';
  const asked = new Set(materialsFor(name).map((f) => f.key));
  return Object.fromEntries(Object.entries(guess).filter(([k]) => asked.has(k as MaterialKey)));
}

/**
 * Review change: the home's items in a room (Room detail, C64, and the Connected items count on C63): the sample items
 * whose place is that room (itemRooms, so the ceiling fans are in the bedrooms and the living room), or whose place names
 * it (a room the homeowner added, e.g. Bedroom), and the items added in it (_items.ts). The new homeowner has only theirs.
 */
export const itemsInRoom = (name: string, fresh: boolean): HomeItem[] => {
  if (!name) return [];
  const n = name.toLowerCase();
  return homeItemsFor(fresh).filter((i) => placesOf(i).includes(name) || i.where.toLowerCase().includes(n));
};

/** Review change: the items in a room under any name it has gone by (renaming it keeps its appliances) */
export const itemsInRoomOf = (room: Room, fresh: boolean): HomeItem[] => {
  const seen = new Set<string>();
  return roomNames(room).flatMap((n) => itemsInRoom(n, fresh)).filter((i) => !seen.has(i.id) && !!seen.add(i.id));
};
