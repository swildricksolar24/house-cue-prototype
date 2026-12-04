import { useSyncExternalStore } from 'react';

/**
 * C88 Property managers and permissions: the landlord's property managers, kept for the visit (sessionStorage).
 * Prototype only: invites aren't sent; a manager signs in passwordless (a code to their email or phone).
 */
export type ManagerPerms = {
  approve: boolean;
  choose: boolean;
  book: boolean;
  pay: boolean;
  signoff: boolean;
  tenants: boolean;
  rules: boolean;
  billing: boolean;
};
export type PermKey = keyof ManagerPerms;

export type Manager = {
  id: string;
  name: string;
  /** Their company, shown after the name on mobile ("Corinne Vasquez · Desert Keys PM") */
  company?: string;
  /** Email or phone the invite goes to */
  contact: string;
  /** Property ids they act on */
  properties: string[];
  perms: ManagerPerms;
  /** Spend limit per request, in dollars (never above the landlord's caps) */
  limit: number;
  status: 'Active' | 'Invite pending';
};

/** The switches, in Figma order, with the short word used in the table's Permissions column */
export const PERM_ROWS: { key: PermKey; label: string; short: string }[] = [
  { key: 'approve', label: 'Approve tenant reports', short: 'approve' },
  { key: 'choose', label: 'Choose vendors', short: 'choose' },
  { key: 'book', label: 'Book', short: 'book' },
  { key: 'pay', label: 'Pay with your card', short: 'pay' },
  { key: 'signoff', label: 'Sign off', short: 'sign off' },
  { key: 'tenants', label: 'Manage tenants', short: 'tenants' },
  { key: 'rules', label: 'Edit property rules', short: 'rules' },
  { key: 'billing', label: 'See billing', short: 'billing' },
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
    properties: ['roosevelt', 'ninth', 'pima'],
    perms: { ...TEMPLATE_PERMS, tenants: true },
    limit: 500,
    status: 'Active',
  },
  {
    id: 'abel',
    name: 'Abel Torres',
    contact: 'abel.torres@example.com',
    properties: ['fourth', 'fairmount'],
    perms: { ...TEMPLATE_PERMS, book: false },
    limit: 250,
    status: 'Invite pending',
  },
];

const KEY = 'hc-property-managers';
const listeners = new Set<() => void>();
let version = 0;

export function getManagers(): Manager[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Manager[]) : START;
  } catch {
    return START;
  }
}

function save(list: Manager[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
  version++;
  listeners.forEach((fn) => fn());
}

export const addManager = (m: Manager) => save([...getManagers(), m]);
export const updateManager = (id: string, patch: Partial<Manager>) => save(getManagers().map((m) => (m.id === id ? { ...m, ...patch } : m)));
/** Remove ends access at once (past actions stay in the log) */
export const removeManager = (id: string) => save(getManagers().filter((m) => m.id !== id));

let cache: { version: number; list: Manager[] } | null = null;
/** The managers; re-renders when they change */
export function useManagers(): Manager[] {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
  );
  if (!cache || cache.version !== version) cache = { version, list: getManagers() };
  return cache.list;
}

/** "Approve, choose, book, tenants" (or "None" when every switch is off) */
export function permSummary(perms: ManagerPerms): string {
  const on = PERM_ROWS.filter((r) => perms[r.key]).map((r) => r.short);
  if (!on.length) return 'None';
  const text = on.join(', ');
  return text[0].toUpperCase() + text.slice(1);
}
