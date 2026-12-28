import { isNewUser } from '../../prototype/newUser';
import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * C88 Property managers and permissions: the landlord's property managers, kept for the visit (sessionStorage).
 * Prototype only: invites aren't sent; a manager signs in passwordless (a code to their email or phone).
 */
type ManagerPerms = {
  approve: boolean;
  choose: boolean;
  book: boolean;
  pay: boolean;
  signoff: boolean;
  tenants: boolean;
  rules: boolean;
  billing: boolean;
};
type PermKey = keyof ManagerPerms;

export type Manager = {
  id: string;
  name: string;
  /** Their company, shown after the name on mobile ("Corinne Vasquez · Desert Keys PM") */
  company?: string;
  /** Email or phone the invite goes to */
  contact: string;
  /** Review change: their phone, for the Call link (a manager invited by phone uses that number) */
  phone?: string;
  /** Property ids they act on */
  properties: string[];
  perms: ManagerPerms;
  /** Spend limit per request, in dollars (never above the landlord's caps) */
  limit: number;
  status: 'Active' | 'Invite pending';
};

/**
 * The switches, in Figma order, with the short word used in the table's Permissions column. Review change: each has
 * a one-line hint and a group (Jobs, then Tenants and account) for the manager's card
 */
export const PERM_ROWS: { key: PermKey; label: string; short: string; hint: string; group: 'jobs' | 'admin' }[] = [
  { key: 'approve', label: 'Approve tenant reports', short: 'approve', hint: 'Accept or decline what tenants report', group: 'jobs' },
  { key: 'choose', label: 'Choose vendors', short: 'choose', hint: 'Pick which pro gets the project', group: 'jobs' },
  { key: 'book', label: 'Book', short: 'book', hint: 'Confirm a time with the pro', group: 'jobs' },
  { key: 'pay', label: 'Pay with your card', short: 'pay', hint: 'Charge projects to your card on file', group: 'jobs' },
  { key: 'signoff', label: 'Sign off', short: 'sign off', hint: 'Confirm the work is done', group: 'jobs' },
  { key: 'tenants', label: 'Manage tenants', short: 'tenants', hint: 'Invite, change or remove tenants', group: 'admin' },
  { key: 'rules', label: 'Edit property rules', short: 'rules', hint: 'Change what the agent may do on a property', group: 'admin' },
  { key: 'billing', label: 'See billing', short: 'billing', hint: 'See invoices and your plan', group: 'admin' },
];

/** What a new manager starts with (the template): approve, choose and book on; pay, billing and rules off */
export const TEMPLATE_PERMS: ManagerPerms = { approve: true, choose: true, book: true, pay: false, signoff: false, tenants: false, rules: false, billing: false };
/** A new manager's starting spend limit per request */
export const TEMPLATE_LIMIT = 250;
/** The stepper moves in $50 steps */
export const LIMIT_STEP = 50;

const START: Manager[] = [
  {
    id: 'corinne',
    name: 'Corinne Vasquez',
    company: 'Desert Keys PM',
    contact: 'corinne@desertkeyspm.example.com',
    phone: '602-555-0148',
    properties: ['roosevelt', 'ninth', 'pima'],
    perms: { ...TEMPLATE_PERMS, tenants: true },
    limit: 500,
    status: 'Active',
  },
  {
    id: 'abel',
    name: 'Abel Torres',
    contact: 'abel.torres@example.com',
    phone: '520-555-0193',
    properties: ['fourth', 'fairmount'],
    perms: { ...TEMPLATE_PERMS, book: false },
    limit: 250,
    status: 'Invite pending',
  },
];

const KEY = 'hc-property-managers';
/** Review change: the new landlord (prototype/newUser.ts) has their own list, which starts empty (not Biff's managers) */
const NEW_KEY = 'hc-new-user-managers';
const keyFor = () => (isNewUser('landlord') ? NEW_KEY : KEY);
const signal = createSignal();
export const getManagers = () => loadJson<Manager[]>('session', keyFor(), keyFor() === NEW_KEY ? [] : START);

function save(list: Manager[]) {
  saveJson('session', keyFor(), list);
  signal.emit();
}

export const addManager = (m: Manager) => save([...getManagers(), m]);
export const updateManager = (id: string, patch: Partial<Manager>) => save(getManagers().map((m) => (m.id === id ? { ...m, ...patch } : m)));
/** Remove ends access at once (past actions stay in the log) */
export const removeManager = (id: string) => save(getManagers().filter((m) => m.id !== id));

let cache: { version: number; key: string; list: Manager[] } | null = null;
/** The managers; re-renders when they change (and reads the other list when the new landlord comes or goes) */
export function useManagers(): Manager[] {
  const version = signal.useChanges();
  const key = keyFor();
  if (!cache || cache.version !== version || cache.key !== key) cache = { version, key, list: getManagers() };
  return cache.list;
}

/** "Approve, choose, book, tenants" (or "None" when every switch is off) */
export function permSummary(perms: ManagerPerms): string {
  const on = PERM_ROWS.filter((r) => perms[r.key]).map((r) => r.short);
  if (!on.length) return 'None';
  const text = on.join(', ');
  return text[0].toUpperCase() + text.slice(1);
}
