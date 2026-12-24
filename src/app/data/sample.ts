import { getAddedProperties, getCompanyName } from '../prototype/portfolio';
import type { TaskIconKind } from '../screens/homeowner/_task-icon';

/**
 * Shared placeholder data for the prototype, taken from the Figma screens (Phoenix/Tucson addresses, invented
 * sample pros — not real Arizona companies). Screen-specific data lives in the screen file; put things here only
 * when several screens show the same record.
 */

export const homeowner = {
  firstName: 'Marty', // Review change: Back to the Future character names for the sample people
  lastName: 'McFly',
  email: 'marty@example.com',
  plan: 'Member' as 'Member' | 'Free',
};

/**
 * Demo account for walking through sign in (prototype only, not in Figma), filled in by the
 * "Use demo account" / "Use demo code" buttons on C02. The code step only accepts this code.
 */
export const demoAccount = {
  email: homeowner.email,
  phone: '602-555-0142',
  code: '123456',
};

/**
 * Review change: the landlord demo is its own person, not Marty. Biff Tannen (fictional Back to the Future name) owns
 * Mesa Verde Holdings, the portfolio the landlord screens (C79…) show and the one he invites Marty to co-manage.
 */
export const landlord = {
  firstName: 'Biff',
  lastName: 'Tannen',
  email: 'biff@example.com',
  /** Review change: the saved business name (Settings › Business name), "Mesa Verde Holdings" until renamed */
  get company() {
    return getCompanyName();
  },
};

/** Landlord demo account: filled in by "Landlord Demo" on the landlord sign in (C02). Same demo code. */
/** Review change: the Tenant Demo on the shortcuts panel signs in as Marvin Berry, the tenant Mesa Verde Holdings invited to 812 S 4th Ave */
export const tenantDemoAccount = {
  email: 'marvin.berry@example.com',
  phone: '520-555-0163',
  code: '123456',
};

export const landlordDemoAccount = {
  email: landlord.email,
  phone: '602-555-0187',
  code: demoAccount.code,
};

/**
 * The pro (vendor) from the J2 Figma frames: Jordan Diaz owns Copperwick Pipe Co., a Tucson plumber. Pro Demo signs in
 * as Jordan; "Pro Demo" on each sign-up step (V01–V06) fills in these values. Invented business, not a real company.
 */
export const pro = {
  firstName: 'Jordan',
  lastName: 'Diaz',
  email: 'jordan@example.com',
  business: 'Copperwick Pipe Co.',
  legalName: 'Copperwick Pipe Co. LLC',
  businessPhone: '520-555-0142',
  mobile: '520-555-0187',
  website: 'sonoranpipe.example',
  ein: 'XX-XXX4821',
  address: '1840 E Example Blvd, Tucson, AZ 85719',
  yearsInBusiness: '12',
};

/** Pro demo account: filled in by "Pro Demo" on the pro sign in (C02, /pro/onboarding/2). Same demo code. */
export const proDemoAccount = {
  email: pro.email,
  phone: pro.mobile,
  code: demoAccount.code,
};

export type Home = { id: string; address: string; city: string; label: string; role: 'owner' | 'landlord' | 'tenant' };

export const homes: Home[] = [
  { id: 'palm', address: '2218 W Palm Ln', city: 'Phoenix', label: 'Member home', role: 'owner' },
  { id: 'cactus', address: '4410 E Cactus Rd', city: 'Phoenix', label: 'Rental', role: 'landlord' },
  { id: 'speedway', address: '815 E Speedway Blvd', city: 'Tucson', label: 'Rental', role: 'landlord' },
];

export const currentHome = homes[0];

/** The homes on Marty's account, as in C38 Multi-home switcher (Figma 26:3187 … 26:3220). Picked from the header / side nav home picker. */
/** Review change: address2 is the optional second address line (apartment, suite or unit), set by Add Property */
export type AccountHome = { id: string; address: string; address2?: string; city: string; zip: string; meta: string; label: string };
export const accountHomes: AccountHome[] = [
  { id: 'palm', address: '2218 W Palm Ln', city: 'Phoenix', zip: '85015', meta: 'Owner · Member · 14 items', label: 'Member home' },
  { id: 'saguaro', address: '5530 E Saguaro Dr', city: 'Tucson', zip: '85712', meta: 'Owner · Free plan · 6 of 10 items', label: 'Free plan' },
  { id: 'mesa-vista', address: '81 N Mesa Vista', city: 'Tucson', zip: '85745', meta: 'Caregiver · Member', label: 'Caregiver' },
  { id: 'pine-ridge', address: '4410 Pine Ridge Rd', city: 'Flagstaff', zip: '86001', meta: 'Owner · Free plan · Booking not available here yet', label: 'Free plan' },
];

type HomeSystem = { id: string; name: string; model: string; age: string };

export const systems: HomeSystem[] = [
  { id: 'ac', name: 'AC / Heat Pump', model: 'Trane XR14', age: '14 years' },
  { id: 'water-heater', name: 'Water Heater', model: 'Rheem', age: '6 years' },
  { id: 'pool-pump', name: 'Pool Pump', model: 'Pentair', age: '3 years' },
];

/**
 * Review change: the home's 14 systems and appliances (the same 14 as C54 Choose active items), listed on C05's
 * "Systems and appliances" view (opened from Home's Your home card) and shown one at a time on C23 System detail
 * (?item=<id>). Status follows the Plan (C11) and Jobs: a task due, overdue, or an open job. Ages count from 2025, like
 * the AC's "14 years old" elsewhere.
 */
export type HomeItem = {
  id: string;
  name: string;
  /** Brand and model, e.g. "Trane XR14" */
  model: string;
  /** Room or place in the home */
  where: string;
  installed: number;
  /** Review change: the serial entered on Add an item (items added in the prototype, screens/homeowner/_items.ts) */
  serial?: string;
  life: string;
  status: string;
  tone: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  icon: TaskIconKind;
  /** Upcoming tasks for this item (Plan, C11) */
  tasks?: { title: string; meta: string; tag: string }[];
};
// Review change: every item has an upcoming task (shown on its page, C23, and in the agent's "Next up")
export const homeItems: HomeItem[] = [
  { id: 'ac', name: 'AC / Heat Pump', model: 'Trane XR14', where: 'Side yard', installed: 2011, life: '15–20 years', status: 'Task due', tone: 'info', icon: 'ac-unit',
    tasks: [{ title: 'Replace HVAC filter', meta: 'Due Nov 28', tag: 'DIY' }, { title: 'Clean condenser coils', meta: 'Due Dec 10', tag: 'Pro' }] },
  { id: 'water-heater', name: 'Water Heater', model: 'Rheem Performance 50', where: 'Garage', installed: 2019, life: '8–12 years', status: 'Task due', tone: 'info', icon: 'water-heater',
    tasks: [{ title: 'Flush water heater', meta: 'Due Dec 3', tag: 'Pro' }] },
  { id: 'dryer', name: 'Dryer', model: 'Maytag MED6230', where: 'Garage', installed: 2018, life: '10–13 years', status: 'Overdue', tone: 'danger', icon: 'dryer',
    tasks: [{ title: 'Clean dryer vent', meta: 'Overdue since Nov 1', tag: 'Overdue' }] },
  { id: 'garbage-disposal', name: 'Garbage Disposal', model: 'InSinkErator Evolution', where: 'Kitchen', installed: 2017, life: '8–15 years', status: 'Pro on site', tone: 'info', icon: 'wrench',
    tasks: [{ title: 'Pro visit: grinding noise', meta: 'Today, 2–4 PM', tag: 'Pro' }] },
  { id: 'pool-pump', name: 'Pool Pump', model: 'Pentair SuperFlo', where: 'Backyard', installed: 2022, life: '8–12 years', status: 'Task due', tone: 'info', icon: 'pool',
    tasks: [{ title: 'Clean pool pump basket', meta: 'Due Nov 30', tag: 'DIY' }] },
  { id: 'roof', name: 'Roof', model: 'Concrete tile', where: 'Roof', installed: 2009, life: '40–50 years', status: 'Task due', tone: 'info', icon: 'roof',
    tasks: [{ title: 'Clean gutters', meta: 'Due Nov 28', tag: 'DIY' }, { title: 'Roof line photo check-up', meta: 'Due Dec 12', tag: 'Check-up' }] },
  { id: 'smoke-alarms', name: 'Smoke Alarms', model: 'First Alert × 4', where: 'Whole home', installed: 2022, life: '10 years', status: 'Good', tone: 'success', icon: 'smoke-alarm',
    tasks: [{ title: 'Test smoke alarms', meta: 'Due Dec 1', tag: 'DIY' }] },
  { id: 'dishwasher', name: 'Dishwasher', model: 'Bosch 300 Series', where: 'Kitchen', installed: 2021, life: '9–12 years', status: 'Good', tone: 'success', icon: 'dishwasher',
    tasks: [{ title: 'Clean dishwasher filter', meta: 'Due Jan 20', tag: 'DIY' }] },
  { id: 'refrigerator', name: 'Refrigerator', model: 'LG LRMVS3006S', where: 'Kitchen', installed: 2020, life: '10–15 years', status: 'Good', tone: 'success', icon: 'fridge',
    tasks: [{ title: 'Replace fridge water filter', meta: 'Due Feb 3', tag: 'DIY' }] },
  { id: 'washer', name: 'Washer', model: 'Maytag MHW6630', where: 'Garage', installed: 2018, life: '10–14 years', status: 'Good', tone: 'success', icon: 'dryer',
    tasks: [{ title: 'Clean washer drain filter', meta: 'Due Jan 12', tag: 'DIY' }] },
  { id: 'garage-door', name: 'Garage Door Opener', model: 'LiftMaster 87504', where: 'Garage', installed: 2016, life: '10–15 years', status: 'Good', tone: 'success', icon: 'garage',
    tasks: [{ title: 'Lubricate garage door rollers', meta: 'Due Apr 22', tag: 'DIY' }] },
  { id: 'water-softener', name: 'Water Softener', model: 'Culligan HE 1.5', where: 'Garage', installed: 2020, life: '10–15 years', status: 'Good', tone: 'success', icon: 'faucet',
    tasks: [{ title: 'Add softener salt', meta: 'Due Dec 10', tag: 'DIY' }] },
  { id: 'ceiling-fans', name: 'Ceiling Fans', model: 'Hunter × 3', where: 'Bedrooms, living room', installed: 2015, life: '10–20 years', status: 'Good', tone: 'success', icon: 'fan',
    tasks: [{ title: 'Switch fans to winter direction', meta: 'Due Dec 1', tag: 'DIY' }] },
  { id: 'irrigation', name: 'Irrigation', model: 'Hunter Pro-C', where: 'Front and back yard', installed: 2019, life: '15–20 years', status: 'Good', tone: 'success', icon: 'sprinkler',
    tasks: [{ title: 'Set winter watering schedule', meta: 'Due Dec 1', tag: 'DIY' }] },
];
export const findHomeItem = (id: string | null | undefined) => homeItems.find((i) => i.id === id) ?? homeItems[0];
/** "2011 · 14 years old" */
// Review change: an item added without an install year (installed 0) reads "Not added"
export const itemAge = (i: HomeItem) => (i.installed ? `${i.installed} · ${2025 - i.installed} years old` : 'Not added');

/**
 * C08 "Finish setting up your home", numbered 1–9 in this order (review change: the order set in review; the setup
 * flow's steps and tracker follow it). The earlier grouping (Your home / Connections / Agent and account) is dropped.
 */
export const setupChecklist = [
  { id: 'payment', label: 'Add a payment method', meta: 'Done', done: true },
  { id: 'rooms', label: 'Add rooms and materials', meta: '5 min', done: false },
  { id: 'systems', label: 'Add systems and appliances', meta: 'Done', done: true },
  { id: 'devices', label: 'Connect devices', meta: '2 min', done: false },
  // Review change: Upload documents moved from 5 to 7; email and calendar moved up to 5 and 6
  { id: 'email', label: 'Import receipts from email', meta: '2 min', done: false },
  { id: 'calendar', label: 'Connect your calendar', meta: '2 min', done: false },
  { id: 'documents', label: 'Upload documents', meta: 'Done', done: true },
  { id: 'agent-prefs', label: 'Set agent preferences', meta: '3 min', done: false },
  { id: 'household', label: 'Invite household', meta: '1 min', done: false },
];

export const agent = {
  name: 'HouseCue agent',
  spendCap: 300,
  spentThisMonth: 0,
};

export type Vendor = {
  id: string;
  name: string;
  trade: string;
  rating: number;
  reviews: number;
  trust: number;
  inNetwork: boolean;
  nearbyJobs: number;
};

/** Invented sample pros (noted in Figma note cards, never real companies) */
export const vendors: Vendor[] = [
  { id: 'desert-air', name: 'Desert Air Comfort', trade: 'HVAC', rating: 4.9, reviews: 128, trust: 92, inNetwork: true, nearbyJobs: 6 },
  { id: 'saguaro', name: 'Saguaro Heating & Cooling', trade: 'HVAC', rating: 4.7, reviews: 86, trust: 88, inNetwork: true, nearbyJobs: 3 },
  { id: 'copper-state', name: 'Copper State Mechanical', trade: 'HVAC', rating: 4.6, reviews: 41, trust: 81, inNetwork: true, nearbyJobs: 2 },
  { id: 'valley-cool', name: 'Valley Cool Pros', trade: 'HVAC', rating: 4.4, reviews: 19, trust: 0, inNetwork: false, nearbyJobs: 1 },
];

export const money = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

/**
 * Smart-home devices in the home (review change: shared by C46 Connected devices "Devices by room" and C24 Add a
 * document "Linked to"). platform = the account they come through. Invented sample devices.
 */
/** The home's rooms in display order (C63 Rooms and materials): used to group devices on C46 and C42 */
export const roomOrder = ['Kitchen', 'Living room', 'Primary bedroom', 'Hall bath', 'Garage'];

/**
 * Review change: the places home items are grouped by on Systems and appliances (C05 ?view=items), one card each: the home's rooms
 * (as on C63), then Outside (yards, roof) and Whole home. An item in more than one room ("Bedrooms, living room") is in
 * each of them.
 */
export const itemPlaces = [...roomOrder, 'Outside', 'Whole home'];
export const itemRooms = (i: HomeItem): string[] => {
  const where = i.where.toLowerCase();
  if (where === 'whole home') return ['Whole home'];
  const rooms = roomOrder.filter((r) => where.includes(r.toLowerCase()) || (r === 'Primary bedroom' && where.includes('bedroom')));
  if (/yard|roof|outside/.test(where)) rooms.push('Outside');
  return rooms;
};

type HomeDevice = { id: string; name: string; room: string; platform: string; reading: string };
export const homeDevices: HomeDevice[] = [
  { id: 'thermostat', name: 'Thermostat', room: 'Living room', platform: 'Google Home / Nest', reading: '72°F · cooling' },
  { id: 'smoke', name: 'Smoke and CO alarm', room: 'Kitchen', platform: 'Google Home / Nest', reading: 'All clear' },
  { id: 'wh-leak', name: 'Leak sensor · water heater', room: 'Garage', platform: 'Google Home / Nest', reading: 'Dry' },
  { id: 'sink-leak', name: 'Leak sensor · under the sink', room: 'Hall bath', platform: 'Apple Home', reading: 'Dry' },
  { id: 'back-door', name: 'Door sensor · back door', room: 'Kitchen', platform: 'Apple Home', reading: 'Closed' },
  // Review change: more devices per room (account counts on the cards match)
  { id: 'coffee-plug', name: 'Smart plug · coffee maker', room: 'Kitchen', platform: 'Google Home / Nest', reading: 'Off' },
  { id: 'floor-lamp', name: 'Smart light · floor lamp', room: 'Living room', platform: 'Google Home / Nest', reading: 'On · 40%' },
  { id: 'bedroom-smoke', name: 'Smoke and CO alarm', room: 'Primary bedroom', platform: 'Google Home / Nest', reading: 'All clear' },
  { id: 'bath-humidity', name: 'Humidity sensor', room: 'Hall bath', platform: 'Apple Home', reading: '48% humidity' },
  { id: 'garage-door', name: 'Garage door sensor', room: 'Garage', platform: 'Alexa / Ring', reading: 'Closed' },
  { id: 'floodlight', name: 'Floodlight motion sensor', room: 'Garage', platform: 'Alexa / Ring', reading: 'No motion' },
  { id: 'bedroom-temp', name: 'Temperature sensor', room: 'Primary bedroom', platform: 'Alexa / Ring', reading: '70°F' },
  // Review change: a device for each item on Systems and appliances (its page's Live data tab, _item-details.ts)
  { id: 'dryer-vibration', name: 'Vibration sensor · dryer', room: 'Garage', platform: 'Alexa / Ring', reading: 'Idle' },
  { id: 'kitchen-sink-leak', name: 'Leak sensor · kitchen sink', room: 'Kitchen', platform: 'Apple Home', reading: 'Dry' },
  { id: 'pool-plug', name: 'Smart plug · pool pump', room: 'Outside', platform: 'Google Home / Nest', reading: 'Running · 6 h a day' },
  { id: 'attic-temp', name: 'Temperature sensor · attic', room: 'Attic', platform: 'Alexa / Ring', reading: '98°F' },
  { id: 'dishwasher-leak', name: 'Leak sensor · dishwasher', room: 'Kitchen', platform: 'Apple Home', reading: 'Dry' },
  { id: 'fridge', name: 'LG ThinQ refrigerator', room: 'Kitchen', platform: 'Google Home / Nest', reading: '37°F · freezer 0°F' },
  { id: 'washer-leak', name: 'Leak sensor · washer', room: 'Garage', platform: 'Google Home / Nest', reading: 'Dry' },
  { id: 'softener-salt', name: 'Salt level sensor', room: 'Garage', platform: 'Alexa / Ring', reading: 'Salt 60%' },
  { id: 'fan-switch', name: 'Smart fan switch · living room', room: 'Living room', platform: 'Google Home / Nest', reading: 'On · speed 2' },
  { id: 'rain-sensor', name: 'Rain sensor · Hunter Pro-C', room: 'Outside', platform: 'Alexa / Ring', reading: 'Dry · watering on' },
];
/** Where devices are grouped (Connected devices, Agent preferences): the rooms, then the attic and outside */
export const deviceRooms = [...roomOrder, 'Attic', 'Outside'];

/**
 * Review change: invites someone can receive (prototype shortcuts → Receive an invite), one per kind of account.
 * Accepting one and signing in adds the account to Choose an account (prototype/accounts.ts). Back to the Future
 * names (fictional); the landlord and tenant invites use the Mesa Verde Holdings portfolio the C79 / C84 screens show.
 */
export type InviteRole = 'homeowner' | 'landlord' | 'tenant';
export type SampleInvite = {
  role: InviteRole;
  /** Who sent it */
  from: string;
  /** Line under "You're invited" */
  description: string;
  /** The home, portfolio or rental, and its second line */
  place: string;
  placeMeta: string;
  /** Your role once you join */
  roleLabel: string;
  can: string[];
  /** Label and items for what someone else decides */
  needsLabel: string;
  needsOk: string[];
  spend: string;
  /** Banner title on Sign in while the invite waits */
  signInTitle: string;
  /** The account it adds to Choose an account */
  account: { id: string; title: string; meta: string };
  /**
   * Every property the account opens, listed on Choose an account (address, city, line under it).  is the
   * screen code it opens; a property without one has no flow in the prototype yet, so its row is disabled.
   */
  properties: { address: string; city: string; meta: string; screen?: string }[];
  /** Homeowner invites also add the home to the home switcher */
  home?: AccountHome;
};

export const sampleInvites: Record<InviteRole, SampleInvite> = {
  homeowner: {
    role: 'homeowner',
    from: 'Emmett Brown',
    description: 'Emmett Brown (owner) invited you to help look after their home on HouseCue.',
    place: '4710 E Camelback Rd, Phoenix',
    placeMeta: 'Your role: Household member · invite sent today · valid for 14 days',
    roleLabel: 'Household member',
    can: ['Ask for repairs and quotes', 'Be the contact for visits'],
    needsLabel: 'Needs Emmett’s OK',
    needsOk: ['Book pros', 'Pay with the home’s payment methods', 'Approve agent actions', 'See documents and valuables'],
    spend: '$0 · everything needs the owner’s OK',
    signInTitle: 'Sign in to join Emmett Brown’s home',
    account: { id: 'camelback', title: 'Emmett Brown’s home', meta: 'Household member · 4710 E Camelback Rd, Phoenix' },
    properties: [{ address: '4710 E Camelback Rd', city: 'Phoenix', meta: 'Household member · Emmett Brown’s home' }],
    home: { id: 'camelback', address: '4710 E Camelback Rd', city: 'Phoenix', zip: '85018', meta: 'Household member · Emmett Brown’s home', label: 'Invited home' },
  },
  landlord: {
    role: 'landlord',
    from: 'Biff Tannen',
    // Review change: the business name parts read the saved name (Settings › Business name)
    get description() {
      return `Biff Tannen (owner, ${getCompanyName()}) invited you to be the property manager of their rentals on HouseCue.`;
    },
    get place() {
      return getCompanyName();
    },
    placeMeta: 'Your role: Property manager · 5 properties · 9 doors · valid for 14 days',
    roleLabel: 'Property manager',
    can: ['See every property, tenant request and project', 'Approve repairs up to $500', 'Message tenants and pros'],
    needsLabel: 'Needs Biff’s OK',
    needsOk: ['Repairs over $500', 'Add or remove properties', 'Change payment methods'],
    spend: '$500 per project',
    get signInTitle() {
      return `Sign in to help manage ${getCompanyName()}`;
    },
    account: {
      id: 'mesa-verde',
      get title() {
        return getCompanyName();
      },
      meta: 'Co-manager · 5 properties · 9 doors',
    },
    // The C79 Portfolio dashboard rentals
    properties: [
      { address: '1418 E Roosevelt St', city: 'Phoenix', meta: '2 units · 2 tenants · 2 open', screen: 'C82' },
      { address: '5602 E Pima St', city: 'Tucson', meta: '4 units · 3 tenants · 1 vacant' },
      { address: '2207 N 9th Ave', city: 'Phoenix', meta: '1 unit · Goldie W. · 1 open' },
      { address: '812 S 4th Ave', city: 'Tucson', meta: '1 unit · Marvin B. · nothing open' },
      { address: '3315 E Fairmount Ave', city: 'Phoenix', meta: 'Vacant · turnover 2 of 5 done' },
    ],
  },
  tenant: {
    role: 'tenant',
    // Review change: the business name parts read the saved name (Settings › Business name)
    get from() {
      return getCompanyName();
    },
    get description() {
      return `${getCompanyName()} (your landlord) invited you to HouseCue for your rental.`;
    },
    place: '1418 E Roosevelt St, Unit A, Phoenix',
    placeMeta: 'Your role: Tenant · invite sent today · valid for 14 days',
    roleLabel: 'Tenant',
    can: ['Report an issue with photos, video or voice', 'Set when pros can visit', 'Follow your repairs'],
    needsLabel: 'Your landlord handles',
    needsOk: ['Booking and paying pros', 'Approving quotes'],
    spend: '$0 · your landlord pays for repairs',
    signInTitle: 'Sign in to join your rental at 1418 E Roosevelt St',
    account: {
      id: 'roosevelt-a',
      title: '1418 E Roosevelt St, Unit A',
      get meta() {
        return `Tenant · Phoenix · managed by ${getCompanyName()}`;
      },
    },
    properties: [
      {
        address: '1418 E Roosevelt St, Unit A',
        city: 'Phoenix',
        get meta() {
          return `Tenant · managed by ${getCompanyName()}`;
        },
        screen: 'C84',
      },
    ],
  },
};

/**
 * Review change: a home you were a household member of whose access has expired, listed (disabled, "Expired") under
 * Household member on Choose an account. Linda McFly is a fictional Back to the Future name; invented address.
 */
export const expiredHouseholdHome = {
  id: 'thomas-rd',
  address: '1922 E Thomas Rd',
  city: 'Phoenix',
  meta: 'Linda McFly’s home · access ended Oct 31',
  note: 'Ask Linda for a new invite',
};

/**
 * Review change: what C12 Task detail shows for each task on C11 Plan (?task=<id>), so every task opens a page about
 * that task. Kind sets the main action: DIY → Mark done, Pro → Hire a pro, Check-up → Start check-up (C61).
 * Invented models, prices and steps (prototype content).
 */
export type PlanTaskDetail = {
  title: string;
  kind: 'DIY' | 'Pro' | 'Check-up';
  overdue?: boolean;
  item: string;
  due: string;
  time: string;
  cost: string;
  part?: { name: string; price: string };
  steps: string[];
  safety: string;
  /** What the DIY coach's camera shows (C26 opened from this task) */
  camera: string;
};

export const planTaskDetails: Record<string, PlanTaskDetail> = {
  'dryer-vent': {
    title: 'Clean dryer vent',
    camera: 'dryer vent hose',
    kind: 'DIY',
    overdue: true,
    item: 'Dryer · Maytag MED6230',
    due: 'Overdue since Nov 1 · every 12 months',
    time: 'About 30 minutes',
    cost: '$0–$20 for a vent brush kit',
    part: { name: 'Dryer vent brush kit, 12 ft', price: 'about $18' },
    steps: [
      'Unplug the dryer, and turn off the gas valve if it’s a gas dryer.',
      'Pull the dryer out and disconnect the vent hose from the back.',
      'Brush out the hose and the wall duct, then vacuum up the lint.',
      'Clean the outside vent flap so it opens freely.',
      'Reconnect the hose, push the dryer back and run it for 10 minutes to check the airflow.',
    ],
    safety: 'Lint is flammable. Unplug the dryer first, and turn off the gas if it’s a gas dryer.',
  },
  'hvac-filter': {
    title: 'Replace HVAC filter',
    camera: 'filter door by the return vent',
    kind: 'DIY',
    item: 'AC / Heat Pump · Trane XR14',
    due: 'Nov 28 · every 90 days',
    time: 'About 15 minutes',
    cost: '$12–$25 for the filter',
    part: { name: 'Filter 16×25×1, MERV 8', price: 'about $14' },
    steps: [
      'Turn the system off at the thermostat.',
      'Open the filter door by the return vent in the hallway.',
      'Note the airflow arrow, then slide the old filter out.',
      'Slide in the new 16×25×1 filter with the arrow pointing toward the unit, and close the door.',
      'Turn the system back on and mark the task done.',
    ],
    safety: 'Turn the system off at the thermostat before you open the filter door.',
  },
  'pool-basket': {
    title: 'Clean pool pump basket',
    camera: 'pool pump lid',
    kind: 'DIY',
    item: 'Pool Pump · Pentair SuperFlo',
    due: 'Nov 30 · every 2 weeks',
    time: 'About 10 minutes',
    cost: 'Free',
    steps: [
      'Turn the pump off at the timer or the breaker.',
      'Close the valves before and after the pump, if you have them.',
      'Unscrew the lid and lift out the basket.',
      'Empty the leaves and rinse the basket with a hose; check it for cracks.',
      'Put it back, check the lid’s O-ring, close the lid and turn the pump back on.',
    ],
    safety: 'Turn the pump off before you open it. A running pump pulls hard on hands and hair.',
  },
  gfci: {
    title: 'Test GFCI outlets',
    camera: 'kitchen GFCI outlet',
    kind: 'Pro',
    item: 'Electrical · 6 GFCI outlets (kitchen, baths, garage, patio)',
    due: 'Nov 30 · every month',
    time: 'About 10 minutes to test',
    cost: 'Free to test · $120–$180 if a pro replaces one',
    steps: [
      'Press TEST on each GFCI outlet; the RESET button should pop out.',
      'Plug in a lamp to check the power is off.',
      'Press RESET; the lamp should come back on.',
      'If an outlet won’t trip or won’t reset, stop using it and book an electrician.',
    ],
    safety: 'Don’t open outlet covers or replace outlets yourself. A faulty GFCI is a job for a licensed electrician.',
  },
  'flush-wh': {
    title: 'Flush water heater',
    camera: 'water heater drain valve',
    kind: 'Pro',
    item: 'Water Heater · Rheem 50 gal, 6 years old',
    due: 'Dec 3 · every 12 months',
    time: 'About 1 hour',
    cost: '$120–$180 for a pro',
    steps: [
      'Turn the water heater off: gas to Pilot, or the breaker for an electric heater.',
      'Shut the cold-water valve on top of the tank.',
      'Attach a hose to the drain valve and run it to a drain outside.',
      'Open a hot tap in the house, then open the drain valve and let it run until the water is clear.',
      'Close the drain, refill the tank with the cold valve open, then turn the heater back on.',
    ],
    safety: 'The water comes out scalding. Let the tank cool for a few hours, and never turn on an electric heater when it’s empty.',
  },
  coils: {
    title: 'Clean AC condenser coils',
    camera: 'outdoor AC unit',
    kind: 'Pro',
    item: 'AC / Heat Pump · Trane XR14, outdoor unit',
    due: 'Dec 10 · every 12 months',
    time: 'About 45 minutes',
    cost: '$90–$150 for a pro, often bundled with a tune-up',
    steps: [
      'Turn the AC off at the thermostat and at the outdoor disconnect.',
      'Clear leaves and debris for 2 feet around the unit.',
      'Spray coil cleaner on the fins and let it soak.',
      'Rinse gently from the inside out with a garden hose; never a pressure washer.',
      'Straighten bent fins with a fin comb, then turn the power back on.',
    ],
    safety: 'Cut the power at the outdoor disconnect before you touch the unit. The fan can start on its own.',
  },
  'roof-check': {
    title: 'Roof line photo check-up',
    camera: 'roof line from the street',
    kind: 'Check-up',
    item: 'Roof · concrete tile, 14 years old',
    due: 'Dec 12 · every 6 months',
    time: 'About 5 minutes',
    cost: 'Free',
    steps: [
      'Stand across the street or in the yard where you can see the whole roof line.',
      'Take 3 photos: the front, the back, and the side that gets the most sun.',
      'Zoom in on cracked or slipped tiles, sagging gutters or dark stains.',
      'Upload them; HouseCue compares them with last time and tells you if anything changed.',
    ],
    safety: 'Stay on the ground. Don’t climb onto the roof; a pro can take a closer look if needed.',
  },
  // Review change (projects always have a pro): was a project with no pro
  gutters: {
    title: 'Clean gutters',
    camera: 'gutter and downspout',
    kind: 'DIY',
    item: 'Roof · gutters and downspouts',
    due: 'Nov 28 · every 12 months',
    time: 'About 45 minutes',
    cost: 'Free · a ladder and a bag',
    steps: [
      'Set the ladder on level ground, with someone holding it.',
      'Scoop the leaves and grit into a bag, starting at a downspout.',
      'Rinse the gutters with a hose toward the downspouts.',
      'Check that water runs out of each downspout, away from the house.',
      'Look for loose brackets or leaks, and note any to fix.',
    ],
    safety: 'Move the ladder instead of reaching, and don’t climb onto the roof. If the gutters are two stories up, hire a pro.',
  },
  // Review change: a task for every item on Systems and appliances, all listed on Plan (C11)
  'smoke-test': {
    title: 'Test smoke alarms',
    camera: 'smoke alarm on the ceiling',
    kind: 'DIY',
    item: 'Smoke Alarms · First Alert × 4',
    due: 'Dec 1 · every month',
    time: 'About 10 minutes',
    cost: 'Free',
    steps: [
      'Tell everyone at home you’re testing the alarms.',
      'Press and hold the test button on each alarm until it sounds.',
      'If one is quiet or chirps, replace its battery and test it again.',
      'Mark the task done once all 4 alarms sound.',
    ],
    safety: 'Use a sturdy step stool, and keep your ears covered; the alarms are loud.',
  },
  'fan-direction': {
    title: 'Switch fans to winter direction',
    camera: 'switch on the fan’s motor housing',
    kind: 'DIY',
    item: 'Ceiling Fans · Hunter × 3',
    due: 'Dec 1 · twice a year',
    time: 'About 10 minutes',
    cost: 'Free',
    steps: [
      'Turn each fan off and wait for the blades to stop.',
      'Flip the direction switch on the motor housing.',
      'Turn the fan on low: it should turn clockwise and push warm air down along the walls.',
    ],
    safety: 'Let the blades stop completely before you reach up, and use a sturdy step stool.',
  },
  'irrigation-winter': {
    title: 'Set winter watering schedule',
    camera: 'irrigation controller screen',
    kind: 'DIY',
    item: 'Irrigation · Hunter Pro-C',
    due: 'Dec 1 · twice a year',
    time: 'About 15 minutes',
    cost: 'Free',
    steps: [
      'Open the controller in the garage and turn the dial to the program.',
      'Set lawn zones to water every 7 days and drip zones every 10 days.',
      'Move the start time to 7 AM so the water doesn’t freeze overnight.',
      'Run zone 1 for a minute to check it, then turn the dial back to Run.',
    ],
    safety: 'Keep the controller dry; don’t open it while it’s raining.',
  },
  'softener-salt': {
    title: 'Add softener salt',
    camera: 'salt tank lid',
    kind: 'DIY',
    item: 'Water Softener · Culligan HE 1.5',
    due: 'Dec 10 · every 6 weeks',
    time: 'About 10 minutes',
    cost: '$12–$20 for 2 bags',
    part: { name: 'Water softener salt pellets, 40 lb', price: 'about $8 a bag' },
    steps: [
      'Lift the lid of the salt tank and check the level.',
      'Break up any crust on top with a broom handle.',
      'Pour in salt until the tank is about half full.',
      'Close the lid; the salt sensor updates within an hour.',
    ],
    safety: 'Lift the bags with your legs, not your back.',
  },
  'washer-filter': {
    title: 'Clean washer drain filter',
    camera: 'access panel at the front bottom of the washer',
    kind: 'DIY',
    item: 'Washer · Maytag MHW6630',
    due: 'Jan 12 · every 3 months',
    time: 'About 20 minutes',
    cost: 'Free',
    steps: [
      'Put a shallow pan and a towel under the access panel at the front bottom.',
      'Open the panel and drain the water through the small hose.',
      'Unscrew the filter, rinse out lint and coins, and screw it back in.',
      'Close the panel and run a short rinse to check for leaks.',
    ],
    safety: 'Let a hot wash cool first; the water in the filter can be hot.',
  },
  'dishwasher-filter': {
    title: 'Clean dishwasher filter',
    camera: 'filter at the bottom of the tub',
    kind: 'DIY',
    item: 'Dishwasher · Bosch 300 Series',
    due: 'Jan 20 · every 2 months',
    time: 'About 15 minutes',
    cost: 'Free',
    steps: [
      'Pull out the bottom rack.',
      'Twist the filter at the bottom of the tub a quarter turn and lift it out.',
      'Rinse it under warm water and scrub it gently with a soft brush.',
      'Put it back and twist until it locks.',
    ],
    safety: 'Watch for broken glass in the filter.',
  },
  'fridge-filter': {
    title: 'Replace fridge water filter',
    camera: 'filter in the top right of the fridge',
    kind: 'DIY',
    item: 'Refrigerator · LG LRMVS3006S',
    due: 'Feb 3 · every 6 months',
    time: 'About 10 minutes',
    cost: '$40–$50 for the filter',
    part: { name: 'LG LT1000P water filter', price: 'about $45' },
    steps: [
      'Open the filter cover in the top right of the fridge.',
      'Turn the old filter a quarter turn to the left and pull it out.',
      'Push the new filter in and turn it to the right until it locks.',
      'Run 2 gallons through the dispenser, then reset the filter light.',
    ],
    safety: 'Keep a towel handy; a little water drips out with the old filter.',
  },
  'garage-rollers': {
    title: 'Lubricate garage door rollers',
    camera: 'rollers and track by the garage door',
    kind: 'DIY',
    item: 'Garage Door Opener · LiftMaster 87504',
    due: 'Apr 22 · every 6 months',
    time: 'About 20 minutes',
    cost: '$8–$12 for spray lubricant',
    part: { name: 'White lithium grease spray', price: 'about $9' },
    steps: [
      'Close the door and unplug the opener.',
      'Wipe the tracks clean with a dry cloth.',
      'Spray a little lubricant on each roller’s bearing and on the hinges.',
      'Plug the opener back in and run the door up and down twice.',
    ],
    safety: 'Never touch the springs or cables; they’re under high tension. Call a pro for those.',
  },
};

/**
 * Review change: Mesa Verde Holdings' upcoming DIY maintenance (invented details). Listed on the landlord Portfolio
 * dashboard's Upcoming maintenance card (C79) and as rows on the landlord Jobs page (C86 Approval queue), where the
 * card's tasks open.
 */
type PortfolioTask = {
  id: string;
  title: string;
  /** Portfolio card line, e.g. "HVAC filter swap · 5602 E Pima (4 units)" */
  cardTitle: string;
  property: string;
  units: string;
  due: string;
  /** Who to ask about access */
  tenant: string;
  time: string;
  cost: string;
  access: string;
  /** Ask the tenant's starting message */
  askDraft: string;
};

export const portfolioTasks: PortfolioTask[] = [
  {
    id: 'hvac-filters',
    title: 'HVAC filter swap',
    cardTitle: 'HVAC filter swap · 5602 E Pima (4 units)',
    property: '5602 E Pima',
    units: '4 units',
    due: 'Due Nov 18',
    tenant: 'Units 1–4 tenants',
    time: 'About 10 min per unit',
    cost: '4 filters · about $48',
    access: '24 h entry notice to each unit',
    askDraft: 'Hi, we’re changing the HVAC filters on Tue, Nov 18. Is 10 AM–noon OK for someone to come in for about 10 minutes?',
  },
  {
    id: 'smoke-alarms',
    title: 'Smoke alarm test',
    cardTitle: 'Smoke alarm test · 2207 N 9th Ave',
    property: '2207 N 9th Ave',
    units: '1 unit',
    due: 'Due Nov 24',
    tenant: 'Goldie W.',
    time: 'About 5 min',
    cost: 'A 9V battery if one chirps · about $5',
    access: 'Ask Goldie for a time',
    askDraft: 'Hi Goldie, it’s time for the yearly smoke alarm test. When could someone stop by for about 5 minutes before Nov 24?',
  },
  // Review change: six more DIY maintenance tasks across the portfolio (invented), so every property has some; by due date
  {
    id: 'gutters-roosevelt',
    title: 'Clean gutters',
    cardTitle: 'Clean gutters · 1418 E Roosevelt (2 units)',
    property: '1418 E Roosevelt',
    units: '2 units',
    due: 'Due Nov 28',
    tenant: 'Clara Clayton and Sam Baines',
    time: 'About 45 min',
    cost: '$0 · a ladder and a bag',
    access: 'Outside only, no entry needed',
    askDraft: 'Hi, someone will be clearing the gutters on Fri, Nov 28 in the morning. No need to be home; it’s all outside.',
  },
  {
    id: 'ac-filter-fourth',
    title: 'Replace the AC filter',
    cardTitle: 'Replace the AC filter · 812 S 4th Ave',
    property: '812 S 4th Ave',
    units: '1 unit',
    due: 'Due Nov 30',
    tenant: 'Marvin B.',
    time: 'About 10 min',
    cost: 'One 20×25 filter · about $12',
    access: 'Ask Marvin (invite pending) or use the lockbox',
    askDraft: 'Hi Marvin, we need to swap the AC filter before Nov 30; it takes about 10 minutes. When works for you?',
  },
  {
    id: 'sprinklers-fairmount',
    title: 'Check the sprinklers',
    cardTitle: 'Check the sprinklers · 3315 E Fairmount Ave',
    property: '3315 E Fairmount Ave',
    units: '1 unit',
    due: 'Due Dec 1',
    tenant: 'Vacant',
    time: 'About 20 min',
    cost: '$0 · replace any broken heads (about $4 each)',
    access: 'Lockbox 4417 (vacant)',
    askDraft: 'Reminder: check the sprinkler heads and timer at 3315 E Fairmount before the next tenant moves in.',
  },
  {
    id: 'caulk-roosevelt-b',
    title: 'Re-caulk the bathtub',
    cardTitle: 'Re-caulk the bathtub · 1418 E Roosevelt · Unit B',
    property: '1418 E Roosevelt · B',
    units: '1 unit',
    due: 'Due Dec 2',
    tenant: 'Sam Baines · Unit B',
    time: 'About 30 min, then 24 h to dry',
    cost: 'A tube of silicone caulk · about $8',
    access: 'Before Sam moves out Nov 30, or at turnover',
    askDraft: 'Hi Sam, before you move out we’d like to re-caulk the tub. Could someone come by for 30 minutes this week? The tub can’t be used for a day after.',
  },
  {
    id: 'water-heater-flush-pima',
    title: 'Flush the water heaters',
    cardTitle: 'Flush the water heaters · 5602 E Pima (4 units)',
    property: '5602 E Pima',
    units: '4 units',
    due: 'Due Dec 5',
    tenant: 'Units 1–3 tenants',
    time: 'About 40 min per heater',
    cost: '$0 · a garden hose',
    access: '24 h entry notice to each unit',
    askDraft: 'Hi, we’re flushing the water heaters on Fri, Dec 5 (yearly maintenance). Hot water will be off for about 40 minutes. Is 1–3 PM OK?',
  },
  {
    id: 'dryer-vent-ninth',
    title: 'Clean the dryer vent',
    cardTitle: 'Clean the dryer vent · 2207 N 9th Ave',
    property: '2207 N 9th Ave',
    units: '1 unit',
    due: 'Due Dec 8',
    tenant: 'Goldie W.',
    time: 'About 30 min',
    cost: 'A vent brush kit · about $15',
    access: 'Ask Goldie for a time',
    askDraft: 'Hi Goldie, it’s time to clean the dryer vent (it helps prevent fires). When could someone stop by for about 30 minutes before Dec 8?',
  },
];

/* ------------------------------------------------------------------------------------------------------------------ */
/* Review change: Mesa Verde Holdings' rentals, shared by the Portfolio dashboard (C79), its property detail page        */
/* (C79 ?property=<id>), its Property rules card and Tenants & access (C82 ?property=). Was local to C79.        */
/* ------------------------------------------------------------------------------------------------------------------ */

type PillTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
export type SpendPeriod = 'month' | 'year';

/** A tenant (or invite, or empty unit) on Tenants & access. Invented Back to the Future names except Clara and the Baineses from Figma's roles. */
export type PropertyTenant = {
  id: string;
  name: string;
  /** Review change: their email and phone (invented), shown in the Tenants & access dialog */
  email?: string;
  phone?: string;
  unit: string;
  status: string;
  tone: PillTone;
  windows: string;
  /** Review change: entry when the tenant is out, as the tenant set it on Access times (C85), e.g. Allowed · lockbox */
  entry?: string;
  /** Review change: the tenant's note for every pro booked for a job at the home (Access times, C85), e.g. "Dog in the yard" */
  proNote?: string;
  since: string;
  /** Mobile list line under the name */
  mobileMeta: string;
};

export type PortfolioProperty = {
  id: string;
  address: string;
  short: string;
  /** Review change: ZIP code (Arizona), for the full mailing address, e.g. on the tenant Home */
  zip?: string;
  city: string;
  units: string;
  /** Units and tenants in one line (mobile list, detail page) */
  mobileMeta: string;
  tenancy: [string, PillTone];
  open: [string, PillTone] | string;
  /** Spent this month (November) and this year to date, against an invented maintenance budget */
  spent: Record<SpendPeriod, number>;
  budget: Record<SpendPeriod, number>;
  allClear?: boolean;
  /** Approval ceilings: this property's own, or the portfolio defaults */
  rules: { routine: number; emergency: number; own: boolean };
  tenants: PropertyTenant[];
  /** Added on Add property during this visit (review change): tagged New on the Portfolio */
  isNew?: boolean;
  /** Review change: an added property's doors (unit name and tenancy), each a row tagged New on the Portfolio table */
  doors?: { unit: string; tenancy: 'vacant' | 'occupied'; tenant?: string }[];
};

export const portfolioProperties: PortfolioProperty[] = [
  {
    id: 'roosevelt',
    address: '1418 E Roosevelt St, Phoenix',
    short: '1418 E Roosevelt St',
    city: 'Phoenix',
    zip: '85006',
    units: '2 units',
    mobileMeta: '2 units · 2 tenants · 2 open',
    tenancy: ['2 active', 'success'],
    open: ['1 awaiting you', 'warning'],
    spent: { month: 412, year: 3210 },
    budget: { month: 500, year: 6000 },
    rules: { routine: 150, emergency: 600, own: true },
    tenants: [
      { id: 'clara', name: 'Clara Clayton', email: 'clara.clayton@example.com', unit: 'A', status: 'Active', tone: 'success', windows: 'Weekdays 7–9 AM', since: 'Mar 1, 2026', mobileMeta: 'Active since Mar 1, 2026 · access times set' },
      { id: 'sam', name: 'Sam Baines', email: 'sam.baines@example.com', unit: 'B', status: 'Moving out Nov 30', tone: 'warning', windows: 'Evenings', since: 'Aug 15, 2025', mobileMeta: 'Active since Aug 15, 2025 · moving out Nov 30' },
    ],
  },
  {
    id: 'pima',
    address: '5602 E Pima St, Tucson',
    short: '5602 E Pima St',
    city: 'Tucson',
    zip: '85716',
    units: '4 units',
    mobileMeta: '4 units · 3 tenants · 1 vacant',
    tenancy: ['3 active', 'success'],
    open: ['1 scheduled', 'info'],
    spent: { month: 368, year: 2940 },
    budget: { month: 600, year: 7200 },
    rules: { routine: 100, emergency: 600, own: false },
    tenants: [
      { id: 'lou', name: 'Lou Caruthers', email: 'lou.caruthers@example.com', unit: '1', status: 'Active', tone: 'success', windows: 'Weekdays 9 AM–noon', since: 'Jan 5, 2026', mobileMeta: 'Active since Jan 5, 2026 · access times set' },
      { id: 'gerald', name: 'Gerald Strickland', email: 'gerald.strickland@example.com', unit: '2', status: 'Active', tone: 'success', windows: 'Any weekday', since: 'Jun 1, 2025', mobileMeta: 'Active since Jun 1, 2025 · access times set' },
      { id: 'douglas', name: 'Douglas Needles', email: 'douglas.needles@example.com', unit: '3', status: 'Active', tone: 'success', windows: 'Weekends', since: 'Sep 12, 2025', mobileMeta: 'Active since Sep 12, 2025 · access times set' },
      { id: 'pima-4', name: 'No tenant', unit: '4', status: 'Vacant', tone: 'neutral', windows: '—', since: 'Since Oct 31', mobileMeta: 'Vacant since Oct 31 · ready to list' },
    ],
  },
  {
    id: 'ninth',
    address: '2207 N 9th Ave, Phoenix',
    short: '2207 N 9th Ave',
    city: 'Phoenix',
    zip: '85007',
    units: '1 unit',
    mobileMeta: '1 unit · Goldie W. · 1 open',
    tenancy: ['Active', 'success'],
    open: ['1 awaiting you', 'warning'],
    spent: { month: 96, year: 1090 },
    budget: { month: 200, year: 2400 },
    rules: { routine: 100, emergency: 600, own: false },
    tenants: [
      { id: 'goldie', name: 'Goldie Wilson', email: 'goldie.wilson@example.com', unit: '—', status: 'Active', tone: 'success', windows: 'Weekdays after 5 PM', since: 'Apr 1, 2024', mobileMeta: 'Active since Apr 1, 2024 · access times set' },
    ],
  },
  {
    id: 'fourth',
    address: '812 S 4th Ave, Tucson',
    short: '812 S 4th Ave',
    city: 'Tucson',
    zip: '85701',
    units: '1 unit',
    mobileMeta: '1 unit · Marvin B. · nothing open',
    tenancy: ['Invite pending', 'warning'],
    open: 'Nothing open',
    spent: { month: 0, year: 0 },
    budget: { month: 150, year: 1800 },
    allClear: true,
    rules: { routine: 100, emergency: 600, own: false },
    tenants: [
      { id: 'marvin', name: 'Marvin Berry', email: 'marvin.berry@example.com', unit: '—', status: 'Invite pending', tone: 'warning', windows: 'Not set yet', since: 'Sent Nov 10', mobileMeta: 'Invite pending · sent Nov 10 · never expires' },
    ],
  },
  {
    id: 'fairmount',
    address: '3315 E Fairmount Ave, Phoenix',
    short: '3315 E Fairmount Ave',
    city: 'Phoenix',
    zip: '85016',
    units: '1 unit',
    mobileMeta: 'Vacant · turnover 2 of 5 done',
    tenancy: ['Vacant · turnover', 'neutral'],
    open: ['2 make-ready', 'info'],
    spent: { month: 308, year: 2180 },
    budget: { month: 300, year: 3600 },
    rules: { routine: 100, emergency: 600, own: false },
    tenants: [],
  },
];

/**
 * The property a ?property=<id> link is about, including ones added on Add property (review change); 1418 E Roosevelt St
 * (the journey's property) when none is given
 */
export const findProperty = (id: string | null | undefined) =>
  [...portfolioProperties, ...getAddedProperties()].find((p) => p.id === id) ?? portfolioProperties[0];

/**
 * Review change: the landlord's Portfolio plan invoices (invented), shared by C89 Portfolio billing and the Portfolio
 * billing dialog on Settings (C34).
 */
export const portfolioInvoices = [
  { date: 'Nov 1, 2026', doors: '8', amount: '$25.99', mobileMeta: '8 doors · Paid · Visa 4242' },
  { date: 'Oct 1, 2026', doors: '8', amount: '$25.99', mobileMeta: '8 doors · Paid' },
  { date: 'Sep 1, 2026', doors: '6', amount: '$21.99', mobileMeta: '6 doors · Paid' },
];
