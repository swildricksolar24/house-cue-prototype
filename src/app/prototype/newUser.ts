import { useSearchParams } from 'react-router-dom';
import { demoAccount, homeowner, landlord, landlordDemoAccount, pro, type AccountHome } from '../data/sample';
import type { ScreenState } from './PrototypeContext';
import { createSignal, loadJson, loadText, saveJson, saveText } from './store';

/**
 * Review change: the four new users on the shortcuts panel (New homeowner, New landlord, New tenant, New pro). Signing
 * up as one marks this tab as that new person until the next sign-in or sign-out, so their pages show empty states
 * instead of the demo accounts' sample data. Each new user is their own invented person (Back to the Future names, like
 * the demos), not Marty, Biff, Marvin or Jordan. sessionStorage, prototype only.
 */
export type NewUserRole = 'homeowner' | 'landlord' | 'tenant' | 'pro';

type NewPerson = { firstName: string; lastName: string; email: string; phone: string; business?: string };

const BASE_PEOPLE: Record<NewUserRole, NewPerson> = {
  homeowner: { firstName: 'Lorraine', lastName: 'Baines', email: 'lorraine@example.com', phone: '602-555-0119' },
  landlord: {
    firstName: 'Emmett',
    lastName: 'Brown',
    email: 'emmett@example.com',
    phone: '602-555-0155',
    business: 'Brown Rentals',
  },
  tenant: { firstName: 'Sally', lastName: 'Baines', email: 'sally@example.com', phone: '520-555-0131' },
  pro: {
    firstName: 'Otis',
    lastName: 'Peabody',
    email: 'otis@example.com',
    phone: '520-555-0172',
    business: 'Hill Valley Plumbing',
  },
};

/**
 * Review change: the person behind a new user. An account added to someone already signed in (Add your home / Add a Pro
 * business, below) belongs to that person, so it uses their name, email and phone; a new user who signed up is their
 * own invented person (BASE_PEOPLE).
 */
export const NEW_PEOPLE: Record<NewUserRole, NewPerson> = {
  get homeowner() {
    return addedAccountPerson('homeowner') ?? BASE_PEOPLE.homeowner;
  },
  get landlord() {
    return BASE_PEOPLE.landlord;
  },
  get tenant() {
    return BASE_PEOPLE.tenant;
  },
  get pro() {
    return addedAccountPerson('pro') ?? BASE_PEOPLE.pro;
  },
};

/**
 * Review change: switching accounts. One person (one sign-in) can have more than one account: the demo homeowner can add
 * a Pro business, the demo pro or landlord can add their home. The added account starts empty like a new user's, but it
 * belongs to the person signed in (signedInAs stays theirs). It's "new" only on its own side of the app (/pro/… for a
 * Pro business, /homeowner/… for a home), so the person's first account keeps its sample data. One added account at a
 * time; any sign-in or sign-out ends it. sessionStorage, prototype only.
 */
export type AccountOwner = 'homeowner' | 'landlord' | 'pro';
export type AddedAccountRole = 'homeowner' | 'pro';
/** Review change: `title`, your title at a Pro business (Owner, Project Manager…); Owner when not set (you added it) */
export type AddedAccount = { id?: string; owner: AccountOwner; role: AddedAccountRole; business?: string; title?: string };
/** The added account that's open now (null: the person's own account is) */
const ADDED_KEY = 'hc-added-account';
/** Review change: every account added this session (a person can have several Pro businesses, e.g. an electric company
 *  and a property management company); the switcher lists them all */
const ADDED_LIST_KEY = 'hc-added-accounts';
export const getAddedAccounts = () => loadJson<AddedAccount[]>('session', ADDED_LIST_KEY, []);
/** Add a Pro business was picked: the pro sign-up (V01) is open for this person, not yet finished */
const ADDING_KEY = 'hc-adding-account';

export const getAddedAccount = () => loadJson<AddedAccount | null>('session', ADDED_KEY, null);
export const getAddingAccount = () => loadJson<AddedAccount | null>('session', ADDING_KEY, null);

/** The demo person who owns an account (Marty, Biff or Jordan) */
export function accountOwnerPerson(owner: AccountOwner): NewPerson {
  if (owner === 'landlord')
    return { firstName: landlord.firstName, lastName: landlord.lastName, email: landlord.email, phone: landlordDemoAccount.phone };
  if (owner === 'pro') return { firstName: pro.firstName, lastName: pro.lastName, email: pro.email, phone: pro.mobile };
  return { firstName: homeowner.firstName, lastName: homeowner.lastName, email: homeowner.email, phone: demoAccount.phone };
}

function addedAccountPerson(role: AddedAccountRole): NewPerson | null {
  const a = getAddedAccount() ?? getAddingAccount();
  return a && a.role === role ? { ...accountOwnerPerson(a.owner), business: a.business } : null;
}

/** Add a Pro business: remember who's adding it while the pro sign-up (V01) is filled in */
export function beginAddAccount(owner: AccountOwner, role: AddedAccountRole) {
  saveJson('session', ADDING_KEY, { owner, role });
  signal.emit();
}

/** The added account exists (Add your home, or V01's Continue for a Pro business): it starts empty, as theirs */
export function addAccount(owner: AccountOwner, role: AddedAccountRole, business?: string) {
  // The accounts added before stay (resetNewUser clears the new user's keys, the added accounts with them)
  const before = getAddedAccounts();
  resetNewUser(role);
  saveJson('session', ADDED_LIST_KEY, before);
  const account: AddedAccount = { id: `${role}-${Date.now().toString(36)}`, owner, role, business: business?.trim() || undefined };
  saveJson('session', ADDED_KEY, account);
  saveJson('session', ADDED_LIST_KEY, [...getAddedAccounts(), account]);
  saveText('session', KEY, role);
  saveText('session', ADDING_KEY, null);
  if (role === 'homeowner') {
    const p = accountOwnerPerson(owner);
    saveJson('session', OWNER_PROFILE_KEY, { firstName: p.firstName, lastName: p.lastName, email: p.email, phone: p.phone });
  }
  signal.emit();
}

/**
 * Review change: open one of the person's accounts from the switcher: an added one (it becomes the open added account,
 * with its business name), or null for their own (no added account open). Prototype: every added Pro business starts
 * empty and shares the new pro's sample state; only its name differs.
 */
export function openAccount(added: AddedAccount | null) {
  if (added) {
    saveJson('session', ADDED_KEY, added);
    saveText('session', KEY, added.role);
    if (added.role === 'pro') saveText('session', BUSINESS_KEY, added.business ?? null);
  } else if (getAddedAccount()) {
    saveText('session', ADDED_KEY, null);
    saveText('session', KEY, null);
  }
  signal.emit();
}

/** The first part of the page's path (homeowner, landlord, tenant, pro…), without the site's base */
export function pathSide(): string | null {
  if (typeof window === 'undefined') return null;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  let p = window.location.pathname;
  if (base && p.startsWith(base)) p = p.slice(base.length);
  return p.split('/')[1] || null;
}

/** The new users' buttons on the shortcuts panel (the current users' are "<Role> Demo") */
export const NEW_USER_LABEL: Record<NewUserRole, string> = {
  homeowner: 'New homeowner',
  landlord: 'New landlord',
  tenant: 'New tenant',
  pro: 'New pro',
};

export const newPersonName = (role: NewUserRole) => `${NEW_PEOPLE[role].firstName} ${NEW_PEOPLE[role].lastName}`;

const KEY = 'hc-new-user';
/** The business name a new pro typed on Join HouseCue as a pro (V01), for the side nav's business switcher */
const BUSINESS_KEY = 'hc-new-user-business';
const signal = createSignal();

function readRaw(): NewUserRole | null {
  const v = loadText('session', KEY);
  return v === 'homeowner' || v === 'landlord' || v === 'tenant' || v === 'pro' ? v : null;
}

/** Review change: an added account (above) is new only on its own side of the app */
function read(): NewUserRole | null {
  const v = readRaw();
  if (!v) return null;
  const added = getAddedAccount();
  return added && added.role === v && pathSide() !== v ? null : v;
}

/** The new user whichever side of the app is open (the account switcher) */
export const getRawNewUser = readRaw;

/** Signed up as a new user of this role (call after setSignedInAs, which clears it) */
export function startNewUser(role: NewUserRole) {
  saveText('session', KEY, role);
  signal.emit();
}

/** Any sign-in or sign-out (accounts.ts setSignedInAs, the Tenant Demo) ends the new user */
export function clearNewUser() {
  saveText('session', KEY, null);
  saveText('session', BUSINESS_KEY, null);
  // Review change: and an account added to the person signed in (or being added)
  saveText('session', ADDED_KEY, null);
  saveText('session', ADDED_LIST_KEY, null);
  saveText('session', ADDING_KEY, null);
  // the new pro's setup steps (vendor/_pro-signup.tsx)
  saveText('session', 'hc-pro-setup', null);
  saveText('session', HOME_KEY, null);
  saveText('session', 'hc-new-user-company', null);
  saveText('session', 'hc-new-user-added', null);
  saveText('session', 'hc-new-user-managers', null);
  saveText('session', 'hc-new-setup-done', null);
  // Review change: and the rooms the new homeowner added (screens/homeowner/_rooms.ts), so they're gone after any
  // sign-in or sign-out, not only when New homeowner starts again
  saveText('session', 'hc-new-owner-rooms', null);
  // Review change: and the items they added (screens/homeowner/_items.ts)
  saveText('session', 'hc-new-owner-items', null);
  // Review change: and the photos and installed dates set on their items' pages
  saveText('session', 'hc-new-owner-item-extras', null);
  // Review change: and the documents they added with Add Document, with their links (screens/homeowner/_linked-docs.ts)
  saveText('session', 'hc-new-owner-linked-docs', null);
  // Review change: and the property details and agent settings saved on the Home page (screens/homeowner/_home-record.ts)
  saveText('session', 'hc-new-owner-property', null);
  saveText('session', 'hc-new-owner-agent-settings', null);
  // Review change: and their usual times at home and connected calendar (prototype/availability.ts)
  saveText('session', 'hc-new-owner-usual-times', null);
  saveText('session', 'hc-new-owner-calendar-link', null);
  // Review change: and their usual quote choices (prototype/quoteDefaults.ts)
  saveText('session', 'hc-new-owner-quote-defaults', null);
  // Review change: and their home's nickname (prototype/homeNickname.ts)
  saveText('session', 'hc-new-owner-nickname', null);
  // Review change: and the properties they added, with their kinds and nicknames (prototype/properties.ts)
  saveText('session', 'hc-new-owner-added-homes', null);
  saveText('session', 'hc-new-owner-home-types', null);
  saveText('session', 'hc-new-owner-home-nicknames', null);
  saveText('session', 'hc-new-owner-budget', null);
  saveText('session', 'hc-new-owner-doc-facts', null);
  saveText('session', 'hc-new-owner-doc-review', null);
  // Review change: and the Property tab's Undo history, the new homeowner's and every home's (screens/homeowner/_home-record.ts),
  // and each room page's (hc-room-undo-…, screens/homeowner/_room-materials.tsx)
  saveText('session', 'hc-new-owner-property-undo', null);
  // Review change: and this visit's Activity Log entries and older-records request (prototype/activityLog.ts)
  saveText('session', 'hc-activity-log', null);
  saveText('session', 'hc-activity-request', null);
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('hc-owner-property-undo-') || k.startsWith('hc-room-undo-'))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* storage unavailable: nothing to clear */
  }
  // Review change: and the home confirmed on Your home (C04, screens/homeowner/_onboarding.tsx saveHome), so the next
  // user's Your home starts blank
  saveText('session', 'hc-signup-home', null);
  // Review change: and the new homeowner's profile (sign-up email and phone, then Your profile, C94)
  saveText('session', OWNER_PROFILE_KEY, null);
  signal.emit();
}

/**
 * Review change: the new homeowner's own details: the email and phone typed on sign-up (C02), then their name, language
 * and theme from Your profile (C94, the second sign-up step). Account's Profile card (C34) shows and edits them, and the
 * pages that greet or credit them use the name. Cleared with the rest of the new user on any sign-in or sign-out.
 */
export type ThemePref = 'device' | 'light' | 'dark';
export type OwnerProfile = { firstName: string; lastName: string; email: string; phone: string; language: string; theme: ThemePref };
const OWNER_PROFILE_KEY = 'hc-new-owner-profile';
const getOwnerProfile = () => loadJson<Partial<OwnerProfile>>('session', OWNER_PROFILE_KEY, {});
export function saveNewOwnerProfile(changes: Partial<OwnerProfile>) {
  saveJson('session', OWNER_PROFILE_KEY, { ...getOwnerProfile(), ...changes });
  signal.emit();
}
/** What the new homeowner has given so far (empty until sign-up) */
export const getNewOwnerProfile = getOwnerProfile;
/**
 * The new homeowner as they gave their details, with Lorraine Baines (NEW_PEOPLE) for anything not given yet (a page
 * opened without signing up)
 */
/** A full name as first name and the rest (Your profile, C94, and Account ask for one Full name) */
export function splitName(full: string): { firstName: string; lastName: string } {
  const [firstName = '', ...rest] = full.trim().split(/\s+/);
  return { firstName, lastName: rest.join(' ') };
}

/** The name on credits: first name and last initial ("Lorraine B."), or just the first name */
export const shortName = (p: { firstName: string; lastName: string }) =>
  p.lastName ? `${p.firstName} ${p.lastName[0]}.` : p.firstName;

export function newHomeowner(): OwnerProfile {
  const p = getOwnerProfile();
  const base = NEW_PEOPLE.homeowner;
  return {
    firstName: p.firstName || base.firstName,
    // A one-word name has no last name (not the sample one)
    lastName: p.firstName ? (p.lastName ?? '') : base.lastName,
    email: p.email || base.email,
    phone: p.phone || base.phone,
    language: p.language || 'English',
    theme: p.theme || 'device',
  };
}

/**
 * Review change: a New user button on the shortcuts panel (and signing up as one) always starts over. Clears the new
 * user (clearNewUser: home, business, properties, managers, setup steps) plus what each role kept for the visit:
 * - homeowner: jobs saved and tasks marked done (prototype/ownerJobs.ts)
 * - landlord: the Portfolio plan, monthly or yearly (prototype/portfolio.ts)
 * - pro: the plan picked on Choose your plan (V53, vendor/_pro-signup.tsx)
 * The new tenant has its own reset (tenantInvite.ts startNewTenant).
 */
export function resetNewUser(role: NewUserRole) {
  clearNewUser();
  const keys: Partial<Record<NewUserRole, string[]>> = {
    homeowner: ['hc-owner-jobs', 'hc-owner-done-tasks', 'hc-owner-book-visit', 'hc-pro-reviews-new'],
    landlord: ['hc-portfolio-plan'],
    pro: ['hc-pro-plan'],
  };
  for (const key of keys[role] ?? []) saveText('session', key, null);
}

export const getNewUser = read;
/** True while this tab is the new user of that role */
export const isNewUser = (role: NewUserRole) => read() === role;

/** Re-renders when the new user starts or ends */
export function useNewUser(): NewUserRole | null {
  signal.useChanges();
  return read();
}

/**
 * Review change: true while this tab is any new user (New homeowner, landlord, tenant or pro). Now only for saved
 * records (a new user's lists start empty). Review change: forms no longer use it: every form starts blank for every
 * user and its sample values are a helper-menu fill-in (useDemoActions, "<Role> Demo").
 */
export function useBlankForm(): boolean {
  return useNewUser() !== null;
}

/**
 * Review change: a page's state for a new user (of one of the roles given, or any): its empty state in place of the
 * sample data. Picking a state on the prototype bar (?state=, Default included) still shows that state.
 */
export function useNewUserState(state: ScreenState, roles?: NewUserRole[]): ScreenState {
  const who = useNewUser();
  const [params] = useSearchParams();
  return who && (!roles || roles.includes(who)) && state === 'default' && !params.has('state') ? 'empty' : state;
}

/** The new homeowner's address, filled in on Your home (C04) with New homeowner */
export const NEW_HOME_ADDRESS = '1727 E Bushnell Ave, Phoenix, AZ 85016';
const HOME_KEY = 'hc-new-user-home';

/** Your home (C04): the new homeowner's one home, from the address they confirmed */
export function setNewHome(address: string) {
  const [street, city = 'Phoenix', stateZip = ''] = address.split(',').map((s) => s.trim());
  const zip = stateZip.match(/\d{5}/)?.[0] ?? '';
  const home: AccountHome = { id: 'new-home', address: street, city, zip, meta: 'Owner · Free plan · 0 items', label: 'Free plan' };
  saveJson('session', HOME_KEY, home);
  signal.emit();
}

/** The new homeowner's home (their only one), or null when this tab isn't the new homeowner */
export function getNewHome(): AccountHome | null {
  if (read() !== 'homeowner') return null;
  return loadJson<AccountHome | null>('session', HOME_KEY, null) ?? {
    id: 'new-home',
    address: '1727 E Bushnell Ave',
    city: 'Phoenix',
    zip: '85016',
    meta: 'Owner · Free plan · 0 items',
    label: 'Free plan',
  };
}

export function setNewProBusiness(name: string) {
  saveText('session', BUSINESS_KEY, name.trim() || null);
}

/** The new pro's business name, or null (not a new pro, or none typed) */
export function getNewProBusiness(): string | null {
  return read() === 'pro' ? loadText('session', BUSINESS_KEY) : null;
}
