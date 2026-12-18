import { useSyncExternalStore } from 'react';
import { accountHomes, homeowner, pro, type AccountHome } from '../data/sample';
import { screenPath, stepPath } from './journeys';
import { NEW_HOME_ADDRESS } from './newUser';
import { LONG_TERM_RENTAL, SHORT_TERM_RENTAL } from './properties';
import { createSignal, loadJson, saveJson, saveText } from './store';
import { signInTenantDemo, startNewTenant } from './tenantInvite';

/**
 * Review change (prototype only, not in Figma): test profiles. A profile is a setup to try the screens with: who signs in
 * (a homeowner, a pro or a tenant), with the sample data or an empty new account, how many properties and what kind each
 * is, a property shared with you, and Pro businesses. Opening one clears this tab's prototype state, sets the setup up in
 * the stores the screens already read (signed-in person, new-user marker, the properties and their kinds, removed sample
 * homes, added accounts), then reloads at its start page, so nothing from before carries over.
 * - Ready-made presets, plus profiles you save (this browser, localStorage)
 * - The open profile is remembered for the tab, so the shortcuts panel can show it, reset it and copy a link to it
 * - A link with ?profile=<code> opens that setup (main.tsx), so a teammate sees the same thing
 * The prototype's sample records (rooms, appliances, plan, projects, documents) belong to the first property only;
 * 5530 E Saguaro Dr has the sample short-term rental cleanings and 4410 Pine Ridge Rd the long-term rental's tenant, so a
 * profile's rentals use those homes first. Pro businesses and shared properties need the sample data (an empty new
 * account has only its own homes).
 */
export type ProfileRole = 'homeowner' | 'pro' | 'tenant';
export type ProfileData = 'sample' | 'empty';
export const PROPERTY_KINDS = ['Primary Residence', 'Additional Residence', LONG_TERM_RENTAL, SHORT_TERM_RENTAL] as const;
export type PropertyKind = (typeof PROPERTY_KINDS)[number];
export const SHARED_ROLES = ['Co-owner', 'Caregiver', 'Property manager'] as const;
export type SharedRole = (typeof SHARED_ROLES)[number];
export type ProfileStart = 'dashboard' | 'properties' | 'property';

export type Profile = {
  id: string;
  name: string;
  role: ProfileRole;
  data: ProfileData;
  /** Homeowner: each property's kind, first one first (1–4). Pro: their own home (none or one) */
  properties: PropertyKind[];
  /** Homeowner with sample data: a property someone shared with you, as this role */
  shared: SharedRole | null;
  /** Homeowner: their Pro businesses. Pro: their own business first (the sample pro's is Copperwick Pipe Co.), then more */
  businesses: string[];
  /** Homeowner: the page it opens on (a pro opens on Today, a tenant on their Home) */
  start: ProfileStart;
};

export const PRESETS: Profile[] = [
  { id: 'preset-owner-1', name: 'Homeowner · 1 property', role: 'homeowner', data: 'sample', properties: ['Primary Residence'], shared: null, businesses: [], start: 'dashboard' },
  {
    id: 'preset-owner-3-pro',
    name: 'Homeowner · 3 properties + 1 Pro business',
    role: 'homeowner',
    data: 'sample',
    properties: ['Primary Residence', 'Additional Residence', LONG_TERM_RENTAL],
    shared: null,
    businesses: ['McFly Electric'],
    start: 'dashboard',
  },
  {
    id: 'preset-landlord',
    name: 'Landlord · home + 2 rentals',
    role: 'homeowner',
    data: 'sample',
    properties: ['Primary Residence', LONG_TERM_RENTAL, SHORT_TERM_RENTAL],
    shared: null,
    businesses: [],
    start: 'properties',
  },
  { id: 'preset-shared', name: 'Homeowner + a co-owned property', role: 'homeowner', data: 'sample', properties: ['Primary Residence'], shared: 'Co-owner', businesses: [], start: 'dashboard' },
  { id: 'preset-new-owner', name: 'New homeowner · 1 property (empty)', role: 'homeowner', data: 'empty', properties: ['Primary Residence'], shared: null, businesses: [], start: 'dashboard' },
  { id: 'preset-pro', name: 'Pro · Copperwick Pipe Co.', role: 'pro', data: 'sample', properties: [], shared: null, businesses: [pro.business], start: 'dashboard' },
  {
    id: 'preset-pro-2',
    name: 'Pro · 2 businesses + own home',
    role: 'pro',
    data: 'sample',
    properties: ['Primary Residence'],
    shared: null,
    businesses: [pro.business, 'Diaz Property Management'],
    start: 'dashboard',
  },
  { id: 'preset-new-pro', name: 'New pro (empty)', role: 'pro', data: 'empty', properties: [], shared: null, businesses: ['Hill Valley Plumbing'], start: 'dashboard' },
  { id: 'preset-tenant', name: 'Tenant', role: 'tenant', data: 'sample', properties: [], shared: null, businesses: [], start: 'dashboard' },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A one-line summary, e.g. "Homeowner · 3 properties (1 rental) · 1 Pro business" */
export function describeProfile(p: Profile): string {
  const parts: string[] = [];
  if (p.role === 'homeowner') {
    const rentals = p.properties.filter((k) => k === LONG_TERM_RENTAL || k === SHORT_TERM_RENTAL).length;
    parts.push('Homeowner', `${plural(p.properties.length, 'property', 'properties')}${rentals ? ` (${plural(rentals, 'rental')})` : ''}`);
    if (p.shared) parts.push(`shared as ${p.shared}`);
    if (p.businesses.length) parts.push(plural(p.businesses.length, 'Pro business', 'Pro businesses'));
  } else if (p.role === 'pro') {
    parts.push('Pro', p.businesses[0] || 'Your Pro business');
    if (p.businesses.length > 1) parts.push(`+${plural(p.businesses.length - 1, 'business', 'businesses')}`);
    if (p.properties.length) parts.push('own home');
  } else parts.push('Tenant');
  if (p.data === 'empty') parts.push('empty');
  return parts.join(' · ');
}

/** What a profile can have: Pro businesses and a shared property need the sample data; a tenant has neither */
export function normalizeProfile(p: Profile): Profile {
  const empty = p.data === 'empty';
  if (p.role === 'tenant') return { ...p, properties: [], shared: null, businesses: [], start: 'dashboard' };
  if (p.role === 'pro')
    return {
      ...p,
      properties: empty ? [] : p.properties.slice(0, 1),
      shared: null,
      businesses: empty ? [p.businesses[0] || 'Hill Valley Plumbing'] : [pro.business, ...p.businesses.slice(1, 3)],
      start: 'dashboard',
    };
  return {
    ...p,
    properties: (p.properties.length ? p.properties : ['Primary Residence' as PropertyKind]).slice(0, 4),
    shared: empty ? null : p.shared,
    businesses: empty ? [] : p.businesses.filter((b) => b.trim()).slice(0, 2),
  };
}

// ——— Saved profiles and the open one ———

const SAVED_KEY = 'hc-saved-profiles';
const CURRENT_KEY = 'hc-profile';
const signal = createSignal();
const savedNow = () => loadJson<Profile[]>('local', SAVED_KEY, []);
let saved = savedNow();
export const useSavedProfiles = () => useSyncExternalStore(signal.subscribe, () => saved, () => saved);

export function saveProfile(p: Profile) {
  saved = [...saved.filter((s) => s.id !== p.id), p];
  saveJson('local', SAVED_KEY, saved);
  signal.emit();
}

export function deleteProfile(id: string) {
  saved = saved.filter((s) => s.id !== id);
  saveJson('local', SAVED_KEY, saved);
  signal.emit();
}

/** The profile this tab opened (null: none, e.g. signed in with Current homeowner) */
export const getCurrentProfile = () => loadJson<Profile | null>('session', CURRENT_KEY, null);

/** Every profile to pick from: the presets, then yours */
export const allProfiles = () => [...PRESETS, ...saved];

// ——— Links ———

const toCode = (p: Profile) => {
  const json = JSON.stringify({ ...p, id: undefined });
  return btoa(String.fromCharCode(...new TextEncoder().encode(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};
const fromCode = (code: string): Profile | null => {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Profile;
    return p && (p.role === 'homeowner' || p.role === 'pro' || p.role === 'tenant') ? normalizeProfile({ ...p, id: 'link' }) : null;
  } catch {
    return null;
  }
};
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** A link that opens this profile (the site's landing page with ?profile=) */
export const profileLink = (p: Profile) => `${window.location.origin}${BASE}/?profile=${toCode(p)}`;

/** Before the app renders (main.tsx): a ?profile= link opens that profile. True when it's reloading to do so. */
export function openProfileFromUrl(): boolean {
  const code = new URLSearchParams(window.location.search).get('profile');
  if (!code) return false;
  const p = fromCode(code);
  if (!p) return false;
  openProfile(p, true);
  return true;
}

// ——— Opening a profile ———

/** The sample homes a profile's later properties use first: the short-term rental's cleanings are Saguaro's, the
 *  long-term rental's tenant is Pine Ridge's */
const SAMPLE_SLOTS: { id: string; kinds: PropertyKind[] }[] = [
  { id: 'saguaro', kinds: [SHORT_TERM_RENTAL, 'Additional Residence'] },
  { id: 'pine-ridge', kinds: [LONG_TERM_RENTAL] },
];
/** Invented addresses for properties past the sample homes */
const EXTRA_HOMES: Omit<AccountHome, 'id' | 'meta' | 'label'>[] = [
  { address: '3907 N 12th St', city: 'Phoenix', zip: '85014' },
  { address: '2650 E Elm St', city: 'Tucson', zip: '85716' },
  { address: '612 W Coronado Rd', city: 'Phoenix', zip: '85003' },
];
const extraHome = (i: number): AccountHome => ({ id: `profile-home-${i + 1}`, ...EXTRA_HOMES[i % EXTRA_HOMES.length], meta: 'Owner · Free plan · 0 items', label: 'Free plan' });

/** Clears this tab's prototype state: every session key but the panel's own (hc-proto-…), and the stored accounts */
function clearState() {
  try {
    const keep = Object.keys(sessionStorage)
      .filter((k) => k.startsWith('hc-proto-'))
      .map((k) => [k, sessionStorage.getItem(k)] as const);
    sessionStorage.clear();
    keep.forEach(([k, v]) => v !== null && sessionStorage.setItem(k, v));
  } catch {
    /* storage unavailable */
  }
  // Accounts and homes joined by invite, the picked home and the homeowner setup's saved steps
  ['hc-joined-homes', 'hc-joined-accounts', 'hc-current-home', 'hc-proto-setup-done'].forEach((k) => saveText('local', k, null));
}

function setUpHomeowner(p: Profile) {
  saveText('session', 'hc-signed-in-as', 'homeowner');
  // The invites waiting on Choose an account are left out, so the profile is only what was picked
  saveJson('session', 'hc-declined-invites', ['landlord', 'tenant']);
  const [first, ...rest] = p.properties;
  if (p.data === 'empty') {
    saveText('session', 'hc-new-user', 'homeowner');
    saveJson('session', 'hc-new-owner-profile', { firstName: 'Lorraine', lastName: 'Baines', email: 'lorraine@example.com', phone: '602-555-0119' });
    const [street, city, stateZip] = NEW_HOME_ADDRESS.split(',').map((s) => s.trim());
    saveJson('session', 'hc-new-user-home', { id: 'new-home', address: street, city, zip: stateZip.match(/\d{5}/)?.[0] ?? '', meta: 'Owner · Free plan · 0 items', label: 'Free plan' });
    const extras = rest.map((_, i) => extraHome(i));
    saveJson('session', 'hc-new-owner-added-homes', extras);
    saveJson('session', 'hc-new-owner-home-types', Object.fromEntries([['new-home', [first]], ...extras.map((h, i) => [h.id, [rest[i]]])]));
    saveText('local', 'hc-current-home', 'new-home');
    return;
  }
  // Sample data: the first property is 2218 W Palm Ln (it has the sample records), then the sample homes that fit, then
  // invented ones; the sample homes not used are taken off
  const types: Record<string, string[]> = { palm: [first] };
  const used = new Set<string>();
  const added: AccountHome[] = [];
  rest.forEach((kind) => {
    const slot = SAMPLE_SLOTS.find((s) => !used.has(s.id) && s.kinds[0] === kind) ?? SAMPLE_SLOTS.find((s) => !used.has(s.id) && s.kinds.includes(kind));
    if (slot) {
      used.add(slot.id);
      types[slot.id] = [kind];
    } else {
      const h = extraHome(added.length);
      added.push(h);
      types[h.id] = [kind];
    }
  });
  const removed = SAMPLE_SLOTS.filter((s) => !used.has(s.id)).map((s) => s.id);
  // Shared with you: 81 N Mesa Vista is the sample caregiver home; another role is the same home with that role
  const mesa = accountHomes.find((h) => h.id === 'mesa-vista')!;
  if (p.shared !== 'Caregiver') removed.push('mesa-vista');
  if (p.shared && p.shared !== 'Caregiver') added.push({ ...mesa, id: 'profile-shared', meta: `${p.shared} · Member`, label: p.shared });
  saveJson('session', 'hc-owner-removed-homes', removed);
  saveJson('session', 'hc-owner-added-homes', added);
  saveJson('session', 'hc-owner-home-types', types);
  saveText('local', 'hc-current-home', 'palm');
  if (p.businesses.length) {
    saveJson('session', 'hc-added-accounts', p.businesses.map((b, i) => ({ id: `pro-profile-${i + 1}`, owner: 'homeowner', role: 'pro', business: b })));
    // As after Add a Pro business: the business is setting up (its go-live checklist)
    saveText('session', 'hc-pro-setup', '[]');
  }
}

function setUpPro(p: Profile) {
  saveText('session', 'hc-signed-in-as', 'pro');
  if (p.data === 'empty') {
    saveText('session', 'hc-new-user', 'pro');
    saveText('session', 'hc-new-user-business', p.businesses[0]);
    saveText('session', 'hc-pro-setup', '[]');
    return;
  }
  // Review change: the sample's second business shows another title than Owner (the account drop-down shows it)
  const more = p.businesses.slice(1).map((b, i) => ({ id: `pro-profile-${i + 1}`, owner: 'pro', role: 'pro', business: b, ...(b === 'Diaz Property Management' ? { title: 'Project Manager' } : {}) }));
  const home = p.properties.length ? [{ id: 'homeowner-profile', owner: 'pro', role: 'homeowner' }] : [];
  if (more.length || home.length) saveJson('session', 'hc-added-accounts', [...home, ...more]);
  // The pro's own home belongs to them (Jordan's name and email on it)
  if (home.length) saveJson('session', 'hc-new-owner-profile', { firstName: pro.firstName, lastName: pro.lastName, email: pro.email, phone: pro.mobile });
}

function startPath(p: Profile): string {
  if (p.role === 'pro') return `${screenPath('V08', 'pro')}?from=signin`;
  if (p.role === 'tenant') return p.data === 'empty' ? stepPath('tenant', 1, 'tenant') : stepPath('tenant', 3, 'tenant');
  if (p.start === 'properties') return screenPath('C95', 'homeowner');
  if (p.start === 'property') return `${screenPath('C95', 'homeowner')}?tab=property`;
  return screenPath('C08', 'homeowner');
}

/**
 * Opens a profile: clears this tab's state, sets the profile up and reloads at its start page. `replace` (a link) keeps
 * the link out of the back history.
 */
export function openProfile(profile: Profile, replace = false) {
  const p = normalizeProfile(profile);
  clearState();
  if (p.role === 'homeowner') setUpHomeowner(p);
  else if (p.role === 'pro') setUpPro(p);
  else if (p.data === 'empty') startNewTenant();
  else signInTenantDemo();
  saveJson('session', CURRENT_KEY, p);
  // The shortcuts panel offers this user's fill-ins (demoUser.ts)
  saveText('local', 'hc-proto-demo-role', p.role);
  saveText('local', 'hc-proto-demo-user', p.data === 'empty' ? 'new' : 'current');
  const url = `${BASE}${startPath(p)}`;
  if (replace) window.location.replace(url);
  else window.location.assign(url);
}

/** The homeowner shown on a profile's summary (for the panel) */
export const profilePerson = (p: Profile) =>
  p.role === 'pro' ? `${pro.firstName} ${pro.lastName}` : p.role === 'tenant' ? 'Tenant' : p.data === 'empty' ? 'Lorraine Baines' : `${homeowner.firstName} ${homeowner.lastName}`;
