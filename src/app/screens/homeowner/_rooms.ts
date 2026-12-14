import type { HomeItem } from '../../data/sample';
import { homeItemsFor, placesOf } from './_items';
import { loadJson, saveJson } from '../../prototype/store';

/**
 * Review change: the home's rooms (C63 Rooms and materials), kept for the tab so rooms added or edited stay after you
 * leave the page, and the Dashboard's Rooms and materials tile counts them. Not a screen (the registry only picks up
 * <CODE>-<slug>.tsx files).
 * The new homeowner starts with none (key cleared when New homeowner starts again, prototype/newUser.ts); everyone else
 * starts with the sample rooms.
 */
export type Room = { id: string; name: string; floor: string; items: number; summary: string };

export const SAMPLE_ROOMS: Room[] = [
  { id: 'kitchen', name: 'Kitchen', floor: 'Porcelain tile', items: 6, summary: 'Porcelain tile · quartz counters · 6 items' },
  { id: 'living', name: 'Living room', floor: 'Oak', items: 2, summary: 'Oak floor · 2 items' },
  { id: 'primary', name: 'Primary bedroom', floor: 'Carpet', items: 1, summary: 'Carpet · 1 item' },
  { id: 'hall-bath', name: 'Hall bath', floor: 'Ceramic tile', items: 3, summary: 'Tile · 3 items' },
  { id: 'garage', name: 'Garage', floor: 'Concrete', items: 4, summary: 'Concrete · 4 items' },
];

export const NEW_ROOMS_KEY = 'hc-new-owner-rooms';
const DEMO_ROOMS_KEY = 'hc-owner-rooms';

/** The rooms for the new homeowner (fresh) or the sample homeowner */
export const loadRooms = (fresh: boolean): Room[] =>
  loadJson<Room[]>('session', fresh ? NEW_ROOMS_KEY : DEMO_ROOMS_KEY, fresh ? [] : SAMPLE_ROOMS);

export const saveRooms = (fresh: boolean, rooms: Room[]) => saveJson('session', fresh ? NEW_ROOMS_KEY : DEMO_ROOMS_KEY, rooms);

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
