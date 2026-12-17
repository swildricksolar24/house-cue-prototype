import { createSignal, loadJson, saveJson } from './store';
import { getHomeTypes, LONG_TERM_RENTAL, SHORT_TERM_RENTAL, usePropertiesChanged } from './properties';
import { useCurrentHome } from './HomeContext';
import { useNewUser } from './newUser';

/**
 * Review change: rental tools on the home account. A rental property gets a Rental tab (screens/homeowner/_rental-tab.tsx):
 * - Long-Term Rental: its units and tenants, tenant requests, the approval limit (one per property) and move-outs
 * - Short-Term Rental (like Airbnb): its stays and the turnover between them (cleaning to book), and the approval limit
 * Maintenance only (no rent or lease amounts). Billed like any home on the plan, plus $2 a month for each unit after
 * the first. Co-hosts, cleaners and property managers are shared on the property (People tab). Kept for the tab
 * (sessionStorage), the new homeowner's apart. Prototype only: 4410 Pine Ridge Rd (long-term) has the sample tenant
 * and requests, 5530 E Saguaro Dr (short-term) the sample stays; any other rental starts empty.
 */
export const RENTAL_TYPE = LONG_TERM_RENTAL;
export const EXTRA_UNIT_PRICE = 2;

export type Tenant = { name: string; email: string; since: string; /** invited, not accepted yet */ invited?: boolean };
export type RentalUnit = { id: string; name: string; tenant?: Tenant; leaseEnd?: string; access?: string; note?: string };
export type RequestUrgency = 'Urgent' | 'Soon' | 'Routine';
export type RentalRequest = {
  id: string;
  unitId: string;
  title: string;
  urgency: RequestUrgency;
  from: string;
  reported: string;
  quote: number;
  /** waiting = over the limit, asks you; auto = the agent approved it under your limit */
  status: 'waiting' | 'approved' | 'declined' | 'auto';
};
/** A short-term stay; cleaning is the turnover after its check-out */
export type Stay = { id: string; guest: string; checkIn: string; checkOut: string; cleaning: 'needed' | 'booked' | 'done' };
export const TURNOVER_STEPS = ['Clean and restock', 'Check for damage', 'Change the door code'];
export const CLEANING_PRICE = 140;
export type MoveOutStep = { label: string; done: boolean };
export type MoveOut = { id: string; unitId: string; tenant: string; date: string; steps: MoveOutStep[] };
export type Rental = { units: RentalUnit[]; requests: RentalRequest[]; moveOuts: MoveOut[]; limit: number; stays?: Stay[] };

export const MOVE_OUT_STEPS = ['Final walkthrough', 'Cleaning and repairs', 'Deposit check'];
export const LIMIT_OPTIONS = [0, 100, 250, 500, 1000];

const key = (fresh: boolean) => (fresh ? 'hc-new-owner-rentals' : 'hc-owner-rentals');
const signal = createSignal();
export const useRentalsChanged = () => signal.useChanges();

function sample(fresh: boolean, homeId: string): Rental {
  if (!fresh && homeId === 'pine-ridge')
    return {
      units: [
        {
          id: 'main',
          name: 'Main house',
          tenant: { name: 'Jennifer Parker', email: 'jennifer.parker@example.com', since: 'Aug 1, 2026' },
          leaseEnd: 'Jul 31, 2027',
          access: 'Weekdays 9 am–5 pm',
        },
        { id: 'casita', name: 'Casita', note: 'Turnover done Dec 2' },
      ],
      requests: [
        { id: 'furnace', unitId: 'main', title: 'Furnace making a rattling noise', urgency: 'Soon', from: 'Jennifer Parker', reported: 'Dec 14', quote: 380, status: 'waiting' },
        { id: 'faucet', unitId: 'main', title: 'Kitchen faucet drips', urgency: 'Routine', from: 'Jennifer Parker', reported: 'Dec 3', quote: 95, status: 'auto' },
      ],
      moveOuts: [],
      limit: 250,
    };
  if (!fresh && homeId === 'saguaro')
    return {
      units: [{ id: 'main', name: 'Whole house' }],
      requests: [],
      moveOuts: [],
      limit: 150,
      stays: [
        { id: 'chen', guest: 'Chen family', checkIn: 'Dec 15, 2026', checkOut: 'Dec 19, 2026', cleaning: 'booked' },
        { id: 'okafor', guest: 'Okafor family', checkIn: 'Dec 20, 2026', checkOut: 'Dec 27, 2026', cleaning: 'needed' },
        { id: 'rivera', guest: 'Sam Rivera', checkIn: 'Dec 30, 2026', checkOut: 'Jan 3, 2027', cleaning: 'needed' },
      ],
    };
  return { units: [{ id: 'main', name: 'Main house' }], requests: [], moveOuts: [], limit: 250 };
}

export const isLongTermRental = (fresh: boolean, homeId: string) => getHomeTypes(fresh, homeId).includes(LONG_TERM_RENTAL);
export const isShortTermRental = (fresh: boolean, homeId: string) => getHomeTypes(fresh, homeId).includes(SHORT_TERM_RENTAL);
/** Either kind of rental */
export const isRental = (fresh: boolean, homeId: string) => isLongTermRental(fresh, homeId) || isShortTermRental(fresh, homeId);

export function getRental(fresh: boolean, homeId: string): Rental {
  return loadJson<Record<string, Rental>>('session', key(fresh), {})[homeId] ?? sample(fresh, homeId);
}

export function saveRental(fresh: boolean, homeId: string, rental: Rental) {
  saveJson('session', key(fresh), { ...loadJson<Record<string, Rental>>('session', key(fresh), {}), [homeId]: rental });
  signal.emit();
}

export const updateRental = (fresh: boolean, homeId: string, change: (r: Rental) => Rental) =>
  saveRental(fresh, homeId, change(getRental(fresh, homeId)));

/** The tenants of a rental (invited ones too) */
export const tenantsOf = (fresh: boolean, homeId: string): Tenant[] =>
  isLongTermRental(fresh, homeId) ? getRental(fresh, homeId).units.flatMap((u) => (u.tenant ? [u.tenant] : [])) : [];

/** What waits for you: a long-term rental's tenant requests over the limit, a short-term one's cleanings to book */
export const waitingCount = (fresh: boolean, homeId: string) =>
  isLongTermRental(fresh, homeId)
    ? getRental(fresh, homeId).requests.filter((r) => r.status === 'waiting').length
    : isShortTermRental(fresh, homeId)
      ? (getRental(fresh, homeId).stays ?? []).filter((s) => s.cleaning === 'needed').length
      : 0;

/** "1 request" / "2 cleanings to book" */
export const waitingLabel = (fresh: boolean, homeId: string, n: number) =>
  isShortTermRental(fresh, homeId) ? `${n} ${n === 1 ? 'cleaning' : 'cleanings'} to book` : `${n} waiting`;

/** Ends every tenant's access (they stop renting, it's inactive or removed); their past requests stay */
export function endAllTenants(fresh: boolean, homeId: string) {
  if (!tenantsOf(fresh, homeId).length) return;
  updateRental(fresh, homeId, (r) => ({ ...r, units: r.units.map((u) => ({ ...u, tenant: undefined, leaseEnd: undefined, access: undefined, note: 'Tenant access ended' })) }));
}

/** "$2/mo for 1 extra unit", or null with one unit */
export function extraUnitCost(units: number): string | null {
  const extra = units - 1;
  return extra > 0 ? `$${extra * EXTRA_UNIT_PRICE}/mo for ${extra} extra ${extra === 1 ? 'unit' : 'units'}` : null;
}

/** How many of the account's active properties are rentals (the menu shows Rentals from two) */
export function useRentalCount(): number {
  const { activeHomes } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  usePropertiesChanged();
  useRentalsChanged();
  return activeHomes.filter((h) => isRental(fresh, h.id)).length;
}

export const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
