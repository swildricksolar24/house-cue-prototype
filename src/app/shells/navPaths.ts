import type { AppRole, HomeownerNavKey, LandlordNavKey, ProNetworkKey, RoleNavKey, TenantNavKey } from '../../components/TabBar/TabBar';
import { getActiveUser, screenPath, type UserKey } from '../prototype/journeys';
import { useCurrentHome, useSingleProperty } from '../prototype/HomeContext';

/**
 * Where each nav item goes in the prototype: the first journey step that shows its screen
 * (Screen Inventory: Home C08, Plan C11, Agent C09, Jobs C40, Account C34, Emergency C22, Notifications C33,
 * home switcher C38; landlord Portfolio C79; tenant Home C84).
 * Getters, so each link is built when it's read and keeps the current user in the URL (/landlord/…, /tenant/…).
 */
const paths = <K extends string>(codes: Record<K, string>, userFor?: (key: K) => UserKey | undefined) => {
  const out = {} as Record<K, string>;
  for (const key of Object.keys(codes) as K[]) {
    // A code may carry a branch, e.g. 'C02?state=signin'
    const [code, query] = codes[key].split('?');
    // A code of '/' is the site root itself (the landing page), the same for every user
    Object.defineProperty(out, key, {
      enumerable: true,
      get: () => (code === '/' ? '/' : screenPath(code, userFor?.(key)) + (query ? `?${query}` : '')),
    });
  }
  return out;
};

/** Review change: Your Pro Network's pages, the same for each role (the user stays in the URL) */
const proNetworkCodes: Record<ProNetworkKey, string> = {
  findPro: 'C56?view=search',
  pros: 'C56?view=pros',
  // The quotes on your requests (Projects' Quotes view)
  quotes: 'C40?view=quotes',
};

export const homeownerPaths: Record<HomeownerNavKey, string> = paths({
  home: 'C08',
  // Review change: Messages opens the messages with a pro (C19), Find a Pro opens C56
  messages: 'C19',
  // Review change: everything with a day, for all properties (_calendar.tsx)
  calendar: 'C95?all=calendar',
  ...proNetworkCodes,
  // Review change: the Home page (C95), under Agent in the menu
  house: 'C95',
  // Review change: the web menu's Appliances and Documents are for all properties (Records is split up, _home-records.tsx) (C95 ?all=…, _all-properties.tsx);
  // a property's own tabs are on its page under Property
  appliances: 'C95?all=appliances',
  budget: 'C95?all=budget',
  documents: 'C95?all=documents',
  suggestions: 'C95?all=suggestions',
  // Review change: everyone across the properties (_all-people.tsx)
  people: 'C95?all=people',
  plan: 'C11',
  agent: 'C09',
  jobs: 'C40',
  // Review change: Help opens C32 (no Settings item: Account, C34, holds the settings too)
  help: 'C32',
  account: 'C34',
});

/**
 * Review change: the landlord nav opens the landlord screens that are built: Jobs → C86 Approval queue (the landlord's
 * jobs, it highlights Jobs) and Account → C34 Settings with the landlord's profile and a Portfolio billing card that opens C89 (review change; was C89
 * directly). Review change: Home and Plan are removed from the landlord nav (they had no landlord screens and were
 * disabled; Portfolio is the landlord's home base).
 */
export const landlordPaths: Record<LandlordNavKey, string> = paths({
  portfolio: 'C79',
  // Review change: the landlord's chats with tenants and pros (_rental-messages.tsx)
  messages: 'C19',
  jobs: 'C86',
  // Review change: Managers opens Property managers and permissions (C88)
  managers: 'C88',
  // Review change: Account opens Settings (C34) with the landlord's profile and a Portfolio billing card (was C89 directly)
  account: 'C34',
  ...proNetworkCodes,
});

/** Tooltip on nav items that are disabled because their flow isn't in the prototype yet */
export const NOT_BUILT = 'Not in the prototype yet';

/**
 * Review change: nav items per role whose flow isn't built yet. They show greyed out and can't be clicked (side nav,
 * tab bar and the phone-width ☰ menu). Remove a key here once its screens exist.
 */
export const navDisabled: { homeowner: HomeownerNavKey[]; landlord: LandlordNavKey[]; tenant: TenantNavKey[] } = {
  homeowner: [],
  landlord: [],
  tenant: [],
};

/** navDisabled for a role, plus Agent while the agent is paused (the shortcuts panel's switch) */
export const disabledNavFor = (role: AppRole, agentPaused: boolean): RoleNavKey[AppRole][] => [
  ...navDisabled[role],
  ...(agentPaused ? (['agent'] as const) : []),
];

/** Review change: Emergency has no landlord flow yet (C22 is the homeowner's), so it's disabled for landlords */
export const emergencyDisabled: Record<'homeowner' | 'landlord' | 'tenant', boolean> = {
  homeowner: false,
  landlord: true,
  tenant: false,
};

/** Where the logo goes per role: the role's first nav item */
export const logoPaths = {
  get homeowner() {
    return homeownerPaths.home;
  },
  get landlord() {
    return landlordPaths.portfolio;
  },
  get tenant() {
    return tenantPaths.home;
  },
};

export const tenantPaths: Record<TenantNavKey, string> = paths({
  home: 'C84',
  agent: 'C09',
  messages: 'C19',
  jobs: 'C40',
  account: 'C34',
  ...proNetworkCodes,
});

/** Each role's nav paths, for the side nav, tab bar and ☰ menu */
export const rolePaths: { [R in AppRole]: Record<RoleNavKey[R], string> } = { homeowner: homeownerPaths, landlord: landlordPaths, tenant: tenantPaths };

/**
 * Review change: the menu's paths for a role (side nav, ☰ menu, phone tab bar). A homeowner with one property has no
 * Properties list: Property opens that property's page.
 */
export function useMenuPaths<R extends AppRole>(r: R): Record<RoleNavKey[R], string> {
  const single = useSingleProperty();
  // Review change: with no property at all, Property opens the page that asks you to add one first
  const none = useCurrentHome().homes.length === 0;
  if (r !== 'homeowner' || !single || none) return rolePaths[r];
  return { ...homeownerPaths, house: `${homeownerPaths.house}?tab=property` } as Record<RoleNavKey[R], string>;
}

/** HC/Web Top Bar links (marketing + onboarding) */
export const topBarPaths = paths({
  // Review change: the logo always opens the site root (/, the landing page), for every user; it opened C39 under the
  // current user (e.g. /tenant/onboarding/1 on the tenant's sign-up)
  home: '/',
  // Its own signed-out page: C39 with ?view=how-it-works (the three steps stacked)
  howItWorks: 'C39?view=how-it-works',
  // Signed-out versions (top bar, no side menu): see C28 / C32 ?visitor=1
  membership: 'C28?visitor=1',
  forPros: 'C39?view=for-pros',
  help: 'C32?visitor=1',
  // Log in opens C02 in sign-in mode (returning user)
  login: 'C02?state=signin',
  // Review change: Get started opens Splash and welcome (C01) first, like the landing page's own Get started buttons
  getStarted: 'C01',
  // On the pro pages (V27, V01–V07) the top bar's site links open the homeowner site as usual; Log in stays the pro's
  // sign in (/pro/onboarding/…?state=signin)
}, (key) => (getActiveUser() === 'pro' && key !== 'login' ? 'homeowner' : undefined));

export const utilityPaths = paths({
  emergency: 'C22',
  notifications: 'C33',
  homeSwitcher: 'C38',
});
