import type { HelpSide } from '../prototype/helpData';

/**
 * Review change: what the Help menu's pop-ups say (shells/HelpMenu.tsx): Getting Started, What's New and Keyboard
 * Shortcuts. Placeholder copy, written to match what the prototype's own pages do.
 */

/** One Getting Started step: a page to open, ticked once you've opened it (from here or anywhere else) */
export type GuideStep = {
  id: string;
  title: string;
  text: string;
  /** The page: its screen code and query */
  code: string;
  search?: string;
  /** Which of the page's variants counts (its query string); every one when left out */
  match?: (params: URLSearchParams) => boolean;
  /** Its tour, when it has one (tours.ts) */
  tour?: string;
};

const DOCUMENTS: GuideStep = {
  id: 'documents',
  title: 'Find your documents',
  text: 'Warranties, receipts, manuals and inspection reports, kept with the home they belong to.',
  code: 'C95',
  search: '?all=documents',
  match: (p) => p.get('all') === 'documents',
};

export const GUIDES: Record<HelpSide, GuideStep[]> = {
  homeowner: [
    { id: 'dashboard', title: 'Look around your dashboard', text: 'What your agent did, what’s coming up, and the checklist to finish setting up.', code: 'C08', tour: 'dashboard' },
    {
      id: 'property',
      title: 'Check your property’s details',
      text: 'Size, year built, systems and HOA. Your agent uses them for your plan and for quotes.',
      code: 'C95',
      search: '?tab=property',
      match: (p) => p.has('tab'),
      tour: 'property',
    },
    { id: 'tasks', title: 'See what’s due', text: 'Upkeep from your plan, reminders and your own to-dos, soonest first.', code: 'C11', tour: 'tasks' },
    { id: 'agent', title: 'Ask your agent something', text: 'A question about your home, or a job you’d like it to handle.', code: 'C09', tour: 'agent' },
    { id: 'find-pro', title: 'Find a pro', text: 'Get quotes from vetted local pros, or choose one yourself.', code: 'C56', tour: 'find-pro' },
    DOCUMENTS,
    {
      id: 'people',
      title: 'Invite your household',
      text: 'Give a partner, family member or caregiver access, with only the permissions you choose.',
      code: 'C95',
      search: '?all=people',
      match: (p) => p.get('all') === 'people',
    },
  ],
  landlord: [
    { id: 'portfolio', title: 'Look around your portfolio', text: 'Rent, occupancy and what needs you, across every rental.', code: 'C79', tour: 'portfolio' },
    {
      id: 'property',
      title: 'Open a property',
      text: 'Its details, units, tenants, tasks and documents, in tabs.',
      code: 'C95',
      search: '?tab=property',
      match: (p) => p.has('tab'),
      tour: 'property',
    },
    { id: 'tasks', title: 'See what’s due', text: 'Upkeep and reminders for all your rentals, soonest first.', code: 'C11', tour: 'tasks' },
    { id: 'find-pro', title: 'Find a pro', text: 'Get quotes from vetted local pros for a repair or a turnover.', code: 'C56', tour: 'find-pro' },
    DOCUMENTS,
  ],
  tenant: [
    { id: 'dashboard', title: 'Look around your home page', text: 'Your rental, your landlord’s contact and anything coming up.', code: 'C08', tour: 'dashboard' },
    { id: 'agent', title: 'Ask your agent something', text: 'Report a repair or ask about your rental, any time.', code: 'C09', tour: 'agent' },
    { id: 'find-pro', title: 'Find a pro', text: 'For anything your landlord doesn’t cover.', code: 'C56', tour: 'find-pro' },
  ],
  pro: [
    { id: 'pro-today', title: 'Look around Today', text: 'Your route, new requests and anything urgent.', code: 'V08', tour: 'pro-today' },
    { id: 'pro-requests', title: 'Answer a request', text: 'Send a quote, or pass. Quick replies win more jobs.', code: 'V09', tour: 'pro-requests' },
    { id: 'pro-jobs', title: 'Check your jobs', text: 'Upcoming visits, jobs in progress and sign-offs.', code: 'V11' },
    { id: 'pro-earnings', title: 'See your earnings', text: 'Payouts, the 30-day holdback and fees.', code: 'V16', tour: 'pro-earnings' },
    { id: 'pro-account', title: 'Finish your profile', text: 'Services, areas, hours and payout details, so homeowners can book you.', code: 'V24' },
  ],
};

export type NewsItem = { id: string; date: string; title: string; text: string; sides: HelpSide[] };

/** Newest first; dates on or before the prototype's today (Nov 18, 2026) */
export const WHATS_NEW: NewsItem[] = [
  {
    id: 'help-menu',
    date: 'Nov 18, 2026',
    title: 'A new Help menu',
    text: 'Tours of each page, a guide to getting started, a chat with our team and a quick way to report a problem.',
    sides: ['homeowner', 'landlord', 'tenant', 'pro'],
  },
  {
    id: 'task-page',
    date: 'Nov 16, 2026',
    title: 'Task pages, redesigned',
    text: 'Steps you can tick off, your notes and files, and a history of every change, each in its own tab.',
    sides: ['homeowner', 'landlord'],
  },
  {
    id: 'emergency',
    date: 'Nov 12, 2026',
    title: 'Report Emergency from any property',
    text: 'It sits at the top of each property’s page, next to where you are.',
    sides: ['homeowner', 'landlord'],
  },
  {
    id: 'pro-account',
    date: 'Nov 9, 2026',
    title: 'Your home and your business, one login',
    text: 'Add Pro Account in the account menu, then switch between them any time.',
    sides: ['homeowner', 'pro'],
  },
  {
    id: 'task-priority',
    date: 'Nov 3, 2026',
    title: 'Priorities and attachments on tasks',
    text: 'Mark a task High, Normal or Low, and attach photos, files and links.',
    sides: ['homeowner', 'landlord'],
  },
];

export const newsFor = (side: HelpSide) => WHATS_NEW.filter((n) => n.sides.includes(side));

/** Web only: a phone has no keyboard shortcuts */
export const SHORTCUTS: { keys: string[]; what: string }[] = [
  { keys: ['?'], what: 'Show keyboard shortcuts' },
  { keys: ['/'], what: 'Search the side menu' },
  { keys: ['['], what: 'Fold or unfold the side menu' },
  { keys: ['Esc'], what: 'Close a pop-up, menu or tour' },
  { keys: ['←', '→'], what: 'Back and Next in a tour, and in pop-ups with arrows' },
  { keys: ['Ctrl', 'Enter'], what: 'Save a task’s notes' },
];
