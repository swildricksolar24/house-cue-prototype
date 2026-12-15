import homeowner from './journeys.homeowner.json';
import vendor from './journeys.vendor.json';
import support from './journeys.support.json';
import admin from './journeys.admin.json';

/** One step of a journey, from the Figma J pages ("<n>. <code> <label> (Mobile|Web)") */
export type JourneyStep = {
  /** Screen ID from the Screen Inventory, e.g. "C08" */
  code: string;
  /** Screen name; for screens reused in several journeys it names the variant (e.g. "Job tracker (tenant, status only)") */
  label: string;
  /** Figma node of the mobile instance on the J page */
  mobile?: string;
  /** Figma node of the web instance on the J page */
  web?: string;
};

export type Journey = {
  slug: string;
  name: string;
  /** Workflow references, e.g. "W7–W12" */
  workflows: string;
  /** Figma section node on the J page */
  figma: string;
  steps: JourneyStep[];
};

/**
 * Screen set (src/app/screens/<role>/). All J1 screens, homeowner, landlord and tenant, live in "homeowner"; the J2
 * pro (vendor) screens live in "vendor"; the J3 support console's in "support"; the J4 admin console's in "admin".
 */
export type RoleKey = 'homeowner' | 'vendor' | 'support' | 'admin';

export const journeys: Record<RoleKey, Journey[]> = {
  homeowner: homeowner as Journey[],
  vendor: vendor as Journey[],
  // J3 Support console (screens in screens/support)
  support: support as Journey[],
  // J4 Admin console (screens in screens/admin)
  admin: admin as Journey[],
};

export const roleNames: Record<RoleKey, string> = {
  homeowner: 'Homeowner',
  vendor: 'Vendor (pro)',
  support: 'Support agent',
  admin: 'Admin',
};

const roleKeys = Object.keys(journeys) as RoleKey[];

function findJourney(role: RoleKey, slug: string | undefined) {
  return journeys[role].find((j) => j.slug === slug);
}

/** Any role's journey by slug (slugs are unique across roles) */
function findAnyJourney(slug: string | undefined) {
  for (const role of roleKeys) {
    const j = findJourney(role, slug);
    if (j) return j;
  }
  return undefined;
}

/** Screen set a journey's screens live in: the pro journeys load from screens/vendor, the rest from screens/homeowner */
export function journeyRole(journey: Journey): RoleKey {
  return roleKeys.find((r) => journeys[r].includes(journey)) ?? 'homeowner';
}

/* ------------------------------------------------------------------ */
/* URLs: /<user>/<journey>/<step>. The user is who you are playing     */
/* (homeowner, landlord or tenant), so the address shows it.           */
/* ------------------------------------------------------------------ */

/** The vendor is "pro" in addresses, as in the homeowner-facing copy (For pros, Join as a pro) */
export type UserKey = 'homeowner' | 'landlord' | 'tenant' | 'pro' | 'support' | 'admin';
export const userKeys: UserKey[] = ['homeowner', 'landlord', 'tenant', 'pro', 'support', 'admin'];

/** Journeys that belong to one user, with the short slug used in their URL: /landlord/portfolio/1, /tenant/home/1 */
const ownJourneys: Record<string, { user: UserKey; slug: string }> = {
  'landlord-portfolio': { user: 'landlord', slug: 'portfolio' },
  tenant: { user: 'tenant', slug: 'home' },
  // The pro's sign-up and go-live (J2): /pro/sign-up/1 … /10 (V27, V01, V02–V07, then V53 and V46)
  'pro-sign-up': { user: 'pro', slug: 'sign-up' },
  // The pro's home in the app (V08 Vendor home / today, the Today tab; V23 Notification center): /pro/today/1 … /2
  'pro-today': { user: 'pro', slug: 'today' },
  // The pro's request inbox (V09 Agent outreach inbox, the Requests tab; V10 Quote builder, V31 Request thread, V61 Post-decision standing, V59 / V60 Quote standing, V58 Customer score panel, V30 Web quote form): /pro/requests/1 … /8
  'pro-requests': { user: 'pro', slug: 'requests' },
  // The pro's own pages in the app (Account → V24 Settings and vacation mode, V22, V40, V38, V39, V37, V56, V54, V55, V28, V25, V42, V43, V44, V45, V51, V19, V36, V41, V29, V62, V63, V64, V65, V67): /pro/profile/1 … /25
  'pro-profile': { user: 'pro', slug: 'profile' },
  // The pro's Earnings pages (V16 Earnings, V17, V18, V35, V50, V48 Web payout setup, V66 Fee credits ledger): /pro/earnings/1 … /7
  'pro-earnings': { user: 'pro', slug: 'earnings' },
  // The pro's Jobs pages (V11 Job list, the Jobs tab; V52, V49, V12 Job detail, V13 On-site check-in, V15 Messages, V33 Change order, V14 Job completion, V34 Cancel job, V32 Visit scheduling, V57 Rate the homeowner, V47 Web job page, V20 Warranty callbacks, V21 Dispute response): /pro/jobs/1 … /14
  'pro-jobs': { user: 'pro', slug: 'jobs' },
  // J3 Support console: /support/sign-in/1, /support/queue/1 …
  'support-sign-in': { user: 'support', slug: 'sign-in' },
  'support-queue': { user: 'support', slug: 'queue' },
  'support-cases': { user: 'support', slug: 'cases' },
  'support-tools': { user: 'support', slug: 'tools' },
  'support-content': { user: 'support', slug: 'content' },
  'support-verification': { user: 'support', slug: 'verification' },
  // J4 Admin console: /admin/sign-in/1, /admin/setup/1–2, /admin/platform/1, /admin/queues/1–5, /admin/cases/1–5,
  // /admin/money/1–6, /admin/agent/1–6, /admin/settings/1–14, /admin/community/1
  'admin-sign-in': { user: 'admin', slug: 'sign-in' },
  'admin-setup': { user: 'admin', slug: 'setup' },
  'admin-platform': { user: 'admin', slug: 'platform' },
  'admin-queues': { user: 'admin', slug: 'queues' },
  'admin-cases': { user: 'admin', slug: 'cases' },
  'admin-money': { user: 'admin', slug: 'money' },
  'admin-agent': { user: 'admin', slug: 'agent' },
  'admin-settings': { user: 'admin', slug: 'settings' },
  'admin-community': { user: 'admin', slug: 'community' },
};

/** The user whose step is on screen. Set by StepPage on every render, so links built anywhere keep that user. */
let activeUser: UserKey = 'homeowner';
export function setActiveUser(user: UserKey) {
  activeUser = user;
}
/** Review change: the user whose step is on screen, for shared screens that differ by user (e.g. C34 Settings) */
export function getActiveUser(): UserKey {
  return activeUser;
}

/**
 * URL of a step inside a journey (step is 1-based). A user's own journey always uses that user's address
 * (/landlord/portfolio/3); shared journeys use the current user's (/landlord/settings-and-account/1).
 */
export function stepPath(journey: string, step: number, user: UserKey = activeUser) {
  if (isLanding(journey, step, user)) return '/';
  const own = ownJourneys[journey];
  return own ? `/${own.user}/${own.slug}/${step}` : `/${user}/${journey}/${step}`;
}

/**
 * Review change: the landing page (C39, homeowner onboarding step 1) lives at / itself, so the site's home address is
 * plain localhost:5174/. Its old address, /homeowner/onboarding/1, redirects there.
 */
export const LANDING = { user: 'homeowner' as UserKey, journey: 'onboarding', step: 1 };
function isLanding(journey: string, step: number, user: UserKey) {
  return user === LANDING.user && journey === LANDING.journey && step === LANDING.step;
}

/** Journey for a URL slug under a user, plus the canonical path when the URL should redirect (old or mismatched links) */
export function journeyFromUrl(user: UserKey, urlSlug: string | undefined) {
  const own = Object.entries(ownJourneys).find(([, o]) => o.user === user && o.slug === urlSlug);
  if (own) return { journey: findAnyJourney(own[0]), redirect: false };
  const journey = findAnyJourney(urlSlug);
  // e.g. /homeowner/landlord-portfolio/2 → /landlord/portfolio/2
  return { journey, redirect: !!journey && !!ownJourneys[journey.slug] };
}

/**
 * First journey step that shows a given screen code, for links that jump across journeys. Looks in the current
 * user's own journey first, so a landlord stays in the landlord journey when the screen is there.
 */
export function screenPath(code: string, user: UserKey = activeUser) {
  const list = roleKeys.flatMap((r) => journeys[r]);
  const ownSlug = Object.entries(ownJourneys).find(([, o]) => o.user === user)?.[0];
  const ordered = [...list.filter((j) => j.slug === ownSlug), ...list.filter((j) => j.slug !== ownSlug)];
  for (const j of ordered) {
    const i = j.steps.findIndex((s) => s.code === code);
    if (i >= 0) return stepPath(j.slug, i + 1, user);
  }
  return '/';
}
