import { getActiveUser } from './journeys';
import { isNewUser } from './newUser';
import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change (When You're Home): the times a homeowner can have someone over, and the calendar they've connected. Their
 * usual times live in Settings (Availability) and start every new quote; each quote keeps its own copy, so changing one
 * doesn't change the other. Kept for the visit (sessionStorage, prototype only); a new homeowner has none.
 */
/** Some days of the week and hours on them. Days: 1 = Monday … 7 = Sunday. Hours: 9 = 9 AM, 13.5 = 1:30 PM */
export type WeekSlot = { days: number[]; from: number; to: number };
/** One date (YYYY-MM-DD) and hours on it */
export type HomeSlot = { day: string; from: number; to: number };
export type HomeTimes = {
  /** 'times': the days and dates below. 'calendar': whatever's free on the calendar, inside `hours` */
  mode: 'times' | 'calendar';
  weekly: WeekSlot[];
  dates: HomeSlot[];
  hours: WeekSlot;
};
export type CalendarLink = { calendar: string; account: string };

export const CALENDARS = ['Google Calendar', 'Microsoft Outlook', 'Apple Calendar'];
/** Who you sign in with for each */
export const CALENDAR_PROVIDER: Record<string, string> = { 'Google Calendar': 'Google', 'Microsoft Outlook': 'Microsoft', 'Apple Calendar': 'Apple' };

export const CALENDAR_HOURS: WeekSlot = { days: [1, 2, 3, 4, 5, 6], from: 8, to: 18 };
/** Marty's, until he changes them */
const SAMPLE: HomeTimes = { mode: 'times', weekly: [{ days: [1, 2, 3, 4, 5], from: 8, to: 11 }], dates: [], hours: CALENDAR_HOURS };

const signal = createSignal();
const timesKey = () => (getActiveUser() === 'landlord' ? 'hc-landlord-usual-times' : isNewUser('homeowner') ? 'hc-new-owner-usual-times' : 'hc-owner-usual-times');
const linkKey = () => (getActiveUser() === 'landlord' ? 'hc-landlord-calendar-link' : isNewUser('homeowner') ? 'hc-new-owner-calendar-link' : 'hc-owner-calendar-link');

export const getUsualTimes = (): HomeTimes | null => loadJson<HomeTimes | null>('session', timesKey(), isNewUser('homeowner') ? null : SAMPLE);
/** Your usual times; re-renders when they change */
export function useUsualTimes() {
  signal.useChanges();
  return getUsualTimes();
}
/** Exact dates belong to one quote, so they're left out */
export function setUsualTimes(t: HomeTimes | undefined) {
  saveJson('session', timesKey(), t ? { ...t, dates: [] } : { ...SAMPLE, weekly: [] });
  signal.emit();
}

/** The calendar you've connected (busy and free times only), or null */
export function useCalendarLink() {
  signal.useChanges();
  return loadJson<CalendarLink | null>('session', linkKey(), null);
}
export function setCalendarLink(link: CalendarLink | null) {
  saveJson('session', linkKey(), link);
  signal.emit();
}

/** What a connected calendar has on it in a usual week (invented): hours you're busy, by day (1 = Monday) */
export const SAMPLE_BUSY: Record<number, [number, number][]> = { 1: [[9, 10], [13, 14.5]], 2: [[8, 12]], 3: [[8, 18]], 4: [[15, 16.5]], 6: [[10, 13]] };
