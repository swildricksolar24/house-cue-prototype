import type { HelpSide } from '../prototype/helpData';

/**
 * Review change: the page tours the Help menu offers (Tour This Page, and Take a Tour's list). Each step points at a
 * part of the page and says what it's for in a sentence or two. A step's `target` is one or more ways to find that
 * part, separated by "|", tried in order (web first, then the phone): a CSS selector, or "heading:<text>", the card or
 * section whose heading reads exactly that. A step with no target is shown in the middle of the page; a step whose
 * target isn't on the page (another layout, an empty account) is left out, so one tour fits web, phone and every user.
 */

export type TourStep = { target?: string; title: string; text: string };
export type Tour = {
  id: string;
  /** The page's name, as Take a Tour lists it */
  name: string;
  /** What the tour covers, under its name */
  summary: string;
  /** Screen code of the page */
  code: string;
  /** Added to the page's address when the tour starts from another page */
  search?: string;
  /** Which of the page's variants it fits (its query string); every one when left out */
  match?: (params: URLSearchParams) => boolean;
  /** And what must be on the page, when the address alone can't tell */
  when?: () => boolean;
  sides: HelpSide[];
  steps: TourStep[];
};

/** The Help button: the side menu's icon on the web, the Help row on the phone's Account tab */
const HELP = '[data-help-trigger]';
const NAV = '.hc-side-nav__items|.hc-tab-bar';
const helpStep: TourStep = {
  target: HELP,
  title: 'Help is always here',
  text: 'Tours like this one, a guide to getting started, help articles, a chat with our team, or a way to report a problem.',
};

const HOME_SIDES: HelpSide[] = ['homeowner', 'landlord', 'tenant'];

export const TOURS: Tour[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    summary: 'What your agent did, what’s coming up and what needs you',
    code: 'C08',
    sides: HOME_SIDES,
    steps: [
      {
        target: '.hc-c08-web__head|.hc-home-header|.hc-app-bar',
        title: 'Your dashboard',
        text: 'Start here. It shows what your agent has done, what’s coming up and anything that needs you.',
      },
      {
        target: 'heading:Agent Budget',
        title: 'Agent Budget',
        text: 'What your agent has spent this month against the cap you set. It asks before going over.',
      },
      { target: '.hc-c08-home', title: 'Your Home', text: 'Your rooms, systems and appliances. The strip along the bottom shows what needs attention.' },
      {
        target: 'heading:Requests and Visits',
        title: 'Requests and Visits',
        text: 'Every job with a pro, from the booked visit to sign-off. Prices you’re still comparing are in Quotes.',
      },
      {
        target: '.hc-setup-checklist',
        title: 'Finish setting up',
        text: 'A few minutes each. The more your agent knows about your home, the better its plans and quotes.',
      },
      { target: NAV, title: 'Get around', text: 'Everything else is in the menu: your properties, tasks, messages, pros and budget.' },
      helpStep,
    ],
  },
  {
    id: 'property',
    name: 'Property',
    summary: 'A home’s details, rooms, appliances, tasks and documents',
    code: 'C95',
    search: '?tab=property',
    match: (p) => !p.has('all'),
    // The property itself, not the Properties list (more than one home, no tab picked)
    when: () => !!document.querySelector('.hc-c95-head'),
    sides: ['homeowner', 'landlord'],
    steps: [
      {
        target: '.hc-c95-head',
        title: 'This property',
        text: 'Everything about one home, in one place. With more than one home, pick it from Properties.',
      },
      {
        target: '.hc-c79-tabs',
        title: 'Tabs',
        text: 'Details, rooms, appliances, tasks, projects, budget and documents. The number on a tab is how many there are.',
      },
      {
        target: '.hc-c95-stack',
        title: 'Details',
        text: 'Keep these up to date. Your agent uses them for your plan, for quotes and to brief a pro before a visit.',
      },
      {
        target: '.hc-c95-emergency__button',
        title: 'Report Emergency',
        text: 'For a leak, no heat or a gas smell. We tell you what to do right now and find a pro fast.',
      },
      helpStep,
    ],
  },
  {
    id: 'tasks',
    name: 'Tasks',
    summary: 'Upkeep, reminders and your own to-dos',
    code: 'C11',
    sides: ['homeowner', 'landlord'],
    steps: [
      {
        target: '.hc-all-props__page-head|.hc-app-bar',
        title: 'Tasks',
        text: 'Upkeep from your home’s plan, reminders and your own to-dos, for all your properties.',
      },
      { target: '.hc-c11-web__actions', title: 'Add a task', text: 'Anything you want to remember, once or on repeat, with a due date and a reminder.' },
      {
        target: '.hc-dt__tools',
        title: 'Find and arrange',
        text: 'Switch to the calendar, search, filter by type or property, and sort.',
      },
      {
        target: '.hc-dt__body|.hc-c40-table-wrap|.hc-c11-list|.hc-task-row',
        title: 'Your list',
        text: 'Soonest first. Open a task to see its steps, mark it done, snooze it or book a pro.',
      },
      helpStep,
    ],
  },
  {
    id: 'task',
    name: 'Task',
    summary: 'Steps, notes and files, and what’s happened to it',
    code: 'C12',
    search: '?task=hvac-filter',
    sides: ['homeowner', 'landlord'],
    steps: [
      { target: '.hc-c12-top|.hc-c12-head', title: 'This task', text: 'What it is, when it’s due, how often it repeats and how important it is.' },
      {
        target: '.hc-c12-actionbar|.hc-bottom-actions',
        title: 'Do it or hand it off',
        text: 'Mark it done or book a pro. More has Snooze, Skip this time, Change schedule and Turn off.',
      },
      {
        target: '.hc-c79-tabs',
        title: 'Tabs',
        text: 'Steps to do it yourself, your notes and files, and a history of everything that’s happened to it.',
      },
      { target: '.hc-item-steps', title: 'Next task', text: 'Move through your tasks without going back to the list.' },
    ],
  },
  {
    id: 'find-pro',
    name: 'Find a Pro',
    summary: 'Get quotes, or choose a pro yourself',
    code: 'C56',
    sides: HOME_SIDES,
    steps: [
      { target: '.hc-c56-web__head|.hc-app-bar', title: 'Find a pro', text: 'Vetted local pros, with their prices, ratings and when they’re free.' },
      { target: '.hc-c56-options', title: 'Ways to find one', text: 'Have your agent get quotes for you, or browse and choose a pro yourself.' },
      helpStep,
    ],
  },
  {
    id: 'agent',
    name: 'Agent',
    summary: 'Ask your agent, or have it book and follow up',
    code: 'C09',
    sides: HOME_SIDES,
    steps: [
      {
        target: '.hc-c09-web__head|.hc-app-bar',
        title: 'Your agent',
        text: 'Ask about your home, or have it get quotes, book a pro and follow up for you.',
      },
      {
        target: '.hc-c09-card--chat|.hc-c09-thread',
        title: 'The conversation',
        text: 'What you’ve asked and what it did. It always asks before it spends money or books anything.',
      },
      { target: '.hc-c09-composer', title: 'Ask', text: 'Type a question, or add a photo of what’s wrong.' },
    ],
  },
  {
    id: 'portfolio',
    name: 'Portfolio',
    summary: 'Your rentals, tenants and what needs you',
    code: 'C79',
    sides: ['landlord'],
    steps: [
      { target: '.hc-c79-web__head|.hc-app-bar', title: 'Your portfolio', text: 'All your rentals at a glance: rent, occupancy and what needs you.' },
      { target: '.hc-c79-web__stats', title: 'The numbers', text: 'This month’s rent, open repairs and vacancies across every property.' },
      { target: '.hc-c79-props|heading:Properties', title: 'Properties', text: 'Each rental with its tenant and status. Open one for its page.' },
      { target: NAV, title: 'Get around', text: 'Jobs, tenants, money and messages are in the menu.' },
      helpStep,
    ],
  },
  {
    id: 'pro-today',
    name: 'Today',
    summary: 'Your day: route, new requests and urgent jobs',
    code: 'V08',
    sides: ['pro'],
    steps: [
      { target: '.hc-pro-web__title|.hc-app-bar', title: 'Today', text: 'Your day at a glance. Start here each morning.' },
      { target: '.hc-v08-stats', title: 'Your numbers', text: 'Jobs today, new requests and what you’ve earned this week.' },
      { target: 'heading:Today’s route|.hc-v08-route', title: 'Today’s route', text: 'Your visits in order, with directions and the customer’s notes.' },
      { target: 'heading:New requests', title: 'New requests', text: 'Homeowners asking for a quote. Reply quickly: they often book the first good one.' },
      { target: NAV, title: 'Get around', text: 'Requests, jobs, earnings and your account are in the menu.' },
    ],
  },
  {
    id: 'pro-requests',
    name: 'Requests',
    summary: 'Quote requests from homeowners',
    code: 'V09',
    sides: ['pro'],
    steps: [
      { target: '.hc-pro-web__title|.hc-app-bar', title: 'Requests', text: 'Homeowners asking for a quote, newest first.' },
      { target: '.hc-v09-table|.hc-pro-card', title: 'Each request', text: 'What they need, where, and by when. Open one to send a quote or pass.' },
    ],
  },
  {
    id: 'pro-earnings',
    name: 'Earnings',
    summary: 'Payouts, holdbacks and fees',
    code: 'V16',
    sides: ['pro'],
    steps: [
      { target: '.hc-pro-web__title|.hc-app-bar', title: 'Earnings', text: 'What you’ve earned, what’s on its way and what’s held back.' },
      { target: '.hc-v16-stats', title: 'Your numbers', text: 'Paid out, pending and the 10% held for 30 days after each job.' },
    ],
  },
];

/** The tour for the page you're on, if it has one */
export const tourFor = (side: HelpSide, code: string | undefined, params: URLSearchParams) =>
  TOURS.find((t) => t.sides.includes(side) && t.code === code && (t.match?.(params) ?? true) && (t.when?.() ?? true));

export const toursFor = (side: HelpSide) => TOURS.filter((t) => t.sides.includes(side));
