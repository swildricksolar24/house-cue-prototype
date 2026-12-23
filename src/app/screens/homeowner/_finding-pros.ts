import type { IconName } from '../../../components/Icon/Icon';
import { propertyAddressNow } from '../../prototype/homeNickname';
import { homeTab, itemPath, propertiesPath } from './_home-links';
import { findHomeItem } from '../../data/sample';
import { screenPath } from '../../prototype/journeys';
import { findPlanTask } from './_saved-tasks';

/**
 * Review change: the pros on Finding pros (C48), shared with the chat (C74) so a pro's Message button opens a chat with
 * that pro (?pro=<id>). Invented sample pros (not real companies).
 */

/**
 * Review change: each pro's card shows the quote and what else matters: the price and how it compares with the other
 * quotes, the earliest visit, trust, licence and reviews, and what happens next for pros who haven't quoted. Prices and
 * pro details match Compare quotes (C14).
 */
export type Outreach = {
  id: string;
  name: string;
  meta: string;
  icon: IconName;
  status: 'Quoted' | 'Viewed' | 'No reply';
  /** Quoted pros: the price in dollars, the earliest visit and what the quote covers */
  quote?: { price: number; earliest: string; covers: string };
  /** "Trust 92 · Licensed · Insured", or a pending check */
  trust?: string;
  checkPending?: boolean;
  reviews?: string;
  /** Review change: the customer rating (stars), from HouseCue job reviews or, for pros new to or not on HouseCue, public reviews */
  rating: { stars: number; count: number; source: 'HouseCue' | 'public' };
  /** Review change: quoted pros are ranked best to worst (place: 1 = best, by trust, price and rating); why this one sits where it does */
  place?: number;
  why?: string;
  /** Review change: found by Get more quotes; shows a New pill */
  added?: boolean;
  /** For pros who haven't quoted: what's happening */
  next?: string;
  /** Review change: the pro's trade, under their name on their page (HVAC when not set) */
  trade?: string;
};

/** Invented sample pros from the Figma frame (not real companies) */
export const outreach: Outreach[] = [
  {
    id: 'zephyrline',
    name: 'Zephyrline HVAC',
    meta: 'On HouseCue · app · quoted 10:02 AM',
    icon: 'check',
    status: 'Quoted',
    quote: { price: 189, earliest: 'Thu, Nov 13', covers: 'Diagnosis and repair · parts extra if needed' },
    trust: 'Trust 92 · Licensed · Insured',
    reviews: '3 recent jobs within 2 miles',
    rating: { stars: 4.8, count: 126, source: 'HouseCue' },
    place: 1,
    why: 'Best match: highest trust and rating, at the median price',
  },
  {
    id: 'saguaro-air',
    name: 'Saguaro Air Pros',
    meta: 'On HouseCue · app · quoted 11:30 AM',
    icon: 'check',
    status: 'Quoted',
    quote: { price: 165, earliest: 'Fri, Nov 14', covers: 'Diagnosis and repair · capacitor included' },
    trust: 'Trust 81 · Licensed · Insured',
    reviews: '1 recent job within 2 miles',
    rating: { stars: 4.6, count: 58, source: 'HouseCue' },
    place: 3,
    why: 'Lowest price, good trust and rating, a day later',
  },
  {
    id: 'desert-peak',
    name: 'Desert Peak Cooling',
    meta: 'Not on HouseCue · email · quoted 12:15 PM',
    icon: 'email',
    status: 'Quoted',
    quote: { price: 210, earliest: 'Thu, Nov 13', covers: 'Diagnosis and repair · 90-day labor warranty' },
    trust: 'Licensed · Background check pending',
    checkPending: true,
    reviews: 'New on HouseCue: no HouseCue jobs yet',
    rating: { stars: 4.3, count: 87, source: 'public' },
    place: 5,
    why: 'Highest price, and booking waits for the background check',
  },
  {
    id: 'mesa-comfort',
    name: 'Mesa Comfort Co.',
    meta: 'On HouseCue · viewed 10:40 AM',
    icon: 'visibility',
    status: 'Viewed',
    trust: 'Trust 77 · Licensed · Insured',
    rating: { stars: 4.5, count: 40, source: 'HouseCue' },
    next: 'Saw your request at 10:40 AM. No quote yet.',
  },
  {
    id: 'bluequail',
    name: 'Bluequail Air Service',
    meta: 'Not on HouseCue · email · no reply yet',
    icon: 'email',
    status: 'No reply',
    reviews: 'Not on HouseCue',
    rating: { stars: 4.1, count: 23, source: 'public' },
    next: 'Emailed at 9:14 AM. Your agent follows up at 3:14 PM.',
  },
];

/**
 * Review change: Get more quotes (at the bottom) has the agent widen the search: after a moment these two are added to
 * the list and ranked with the others. Ocotillo Air Repair matches Compare quotes (C14).
 */
export const morePros: Outreach[] = [
  {
    id: 'copper-state',
    name: 'Copper State Heating & Air',
    meta: 'On HouseCue · app · quoted just now',
    icon: 'check',
    status: 'Quoted',
    quote: { price: 199, earliest: 'Fri, Nov 14', covers: 'Diagnosis and repair · 1-year parts and labor warranty' },
    trust: 'Trust 85 · Licensed · Insured',
    reviews: '2 recent jobs within 3 miles',
    rating: { stars: 4.7, count: 94, source: 'HouseCue' },
    place: 2,
    why: 'High trust and rating, a little above the median price',
    added: true,
  },
  {
    id: 'ocotillo',
    name: 'Ocotillo Air Repair',
    meta: 'Not on HouseCue · email · quoted just now',
    icon: 'email',
    status: 'Quoted',
    quote: { price: 175, earliest: 'Wed, Nov 12', covers: 'Diagnosis and repair · parts extra if needed' },
    trust: 'Trust 64 · Licensed · Insured',
    reviews: 'Outside your usual area · 8 miles away',
    rating: { stars: 4.2, count: 31, source: 'public' },
    place: 4,
    why: 'Low price and the earliest visit, but lower trust and farther away',
    added: true,
  },
];

/**
 * Review change: Hire a pro on a Plan task (?task=<id>) finds pros for that task's trade instead of the AC pros above.
 * Each trade has its own invented pros (not real companies); their quotes, ranking and status follow the AC list, with
 * prices scaled to the task (so the lowest, median and highest stay in the same places). AC tasks keep the AC pros.
 */
type CoreTrade = 'dryer-vent' | 'appliance' | 'pool' | 'electrical' | 'plumbing' | 'roof' | 'irrigation' | 'garage' | 'handyman' | 'pest' | 'landscaping';
/** Review change: the kinds of work added to the list (_work-kinds.ts), each with its usual price, what's included and how its vendors are named */
const MORE_TRADES = {
  gutters: { kind: 'Gutters', price: 160, included: 'downspout flush included', words: ['Gutter Co.', 'Gutters', 'Seamless Gutter'] },
  painting: { kind: 'Painting', price: 420, included: 'two coats and prep included', words: ['Painting', 'Paint Co.', 'Painters'] },
  drywall: { kind: 'Drywall', price: 230, included: 'texture match included', words: ['Drywall', 'Drywall Repair', 'Wall & Texture'] },
  flooring: { kind: 'Flooring', price: 540, included: 'old floor haul-away included', words: ['Flooring', 'Tile & Floor', 'Floor Co.'] },
  carpentry: { kind: 'Carpentry', price: 310, included: 'hardware included', words: ['Carpentry', 'Woodworks', 'Trim & Cabinet'] },
  'windows-doors': { kind: 'Windows and doors', price: 240, included: 'track cleaning included', words: ['Window & Door', 'Glass & Screen', 'Door Co.'] },
  locksmith: { kind: 'Locksmith', price: 130, included: 'two new keys included', words: ['Lock & Key', 'Locksmith', 'Lock Co.'] },
  cleaning: { kind: 'Cleaning', price: 180, included: 'supplies included', words: ['Home Cleaning', 'Cleaning Co.', 'Clean Team'] },
  tree: { kind: 'Tree service', price: 380, included: 'haul-away included', words: ['Tree Care', 'Tree Service', 'Arbor Co.'] },
  fencing: { kind: 'Fencing', price: 350, included: 'post check included', words: ['Fence Co.', 'Fence & Gate', 'Fencing'] },
  concrete: { kind: 'Concrete and masonry', price: 620, included: 'cleanup included', words: ['Concrete', 'Masonry', 'Block & Paver'] },
  insulation: { kind: 'Insulation', price: 690, included: 'draft check included', words: ['Insulation', 'Attic & Insulation', 'Insulating Co.'] },
  remodeling: { kind: 'Remodeling', price: 4800, included: 'design visit included', words: ['Remodeling', 'Kitchen & Bath', 'Design Build'] },
  solar: { kind: 'Solar', price: 290, included: 'output test included', words: ['Solar', 'Solar Service', 'Solar & Battery'] },
  security: { kind: 'Security and smart home', price: 210, included: 'app setup included', words: ['Security', 'Smart Home', 'Alarm & Camera'] },
  junk: { kind: 'Junk removal', price: 170, included: 'dump fees included', words: ['Junk Removal', 'Hauling', 'Haul-Away'] },
  moving: { kind: 'Moving', price: 460, included: 'blankets and straps included', words: ['Moving', 'Movers', 'Moving Co.'] },
};
type MoreTrade = keyof typeof MORE_TRADES;
type TradeKey = CoreTrade | MoreTrade;
const FIRST_NAMES = ['Two Quail', 'Dusty Boot', 'Prickly Pear', 'Long Shadow', 'Quiet Canyon', 'Red Wren', 'Little Arroyo', 'Silver Sage', 'Blue Javelina', 'Tall Yucca', 'Lazy Lizard'];
const moreTrades = Object.fromEntries(
  Object.entries(MORE_TRADES).map(([key, t], k) => [key, { label: t.kind, included: t.included, names: Array.from({ length: 7 }, (_, i) => `${FIRST_NAMES[(k * 4 + i) % FIRST_NAMES.length]} ${t.words[i % t.words.length]}`) }]),
) as Record<MoreTrade, { label: string; included: string; names: string[] }>;
const TRADES: Record<TradeKey, { label: string; included: string; names: string[] }> = {
  ...moreTrades,
  'dryer-vent': {
    label: 'Dryer vents',
    included: 'outside vent flap included',
    names: ['Lintline Vent Care', 'Clearflow Dryer Vents', 'Sonoran Vent Sweep', 'Ventwise AZ', 'Ironwood Duct & Vent', 'Camelback Vent Pros', 'Roadrunner Lint Busters'],
  },
  appliance: {
    label: 'Appliance repair',
    included: 'part fitted at cost',
    names: ['Ridgeway Appliance Repair', 'Palo Verde Appliance Co.', 'Kitchen Medic AZ', 'Brightline Appliance Service', 'Coyote Appliance Fix', 'Sunbelt Appliance Pros', 'Mesquite Home Appliance'],
  },
  pool: {
    label: 'Pool service',
    included: 'lid gasket check included',
    names: ['Clearwater Pool Service', 'Oasis Pump & Pool', 'Bluewash Pool Co.', 'Desert Splash Pools', 'Agave Pool Techs', 'Sunpool Maintenance', 'Cactus Wren Pool Care'],
  },
  electrical: {
    label: 'Electrical',
    included: 'one outlet replacement included',
    names: ['Voltage Valley Electric', 'Brightwire Electric', 'Saguaro Spark Electrical', 'Copperline Electric', 'Haboob Electric Co.', 'Ampwise Electrical', 'Red Rock Wiring'],
  },
  plumbing: {
    label: 'Plumbing',
    included: 'drain valve check included',
    names: ['Cholla Plumbing', 'Wellspring Plumbing Co.', 'Monsoon Plumbing', 'Pipewise AZ', 'Arroyo Plumbing & Drain', 'Sunwater Plumbing', 'Gila Flow Plumbing'],
  },
  roof: {
    label: 'Roofing',
    included: 'photo report included',
    names: ['Mesa Tile Roofing', 'Highpoint Roof Care', 'Adobe Roof Co.', 'Skyline Tile & Roof', 'Juniper Roofing', 'Copper Ridge Roofing', 'Sunrise Roof Inspections'],
  },
  irrigation: {
    label: 'Irrigation',
    included: 'controller check included',
    names: ['Greenline Irrigation', 'Dripwise Landscapes', 'Ocotillo Sprinkler Co.', 'Desert Bloom Irrigation', 'Mulberry Sprinkler Service', 'Palo Brea Landscape', 'Sagebrush Irrigation'],
  },
  garage: {
    label: 'Garage doors',
    included: 'spring and cable check included',
    names: ['Liftright Garage Doors', 'Overhead Pros AZ', 'Sentinel Garage Door Co.', 'Canyon Garage Service', 'Doorline Garage Repair', 'Trackwise Garage Doors', 'Vulture Peak Garage Co.'],
  },
  handyman: {
    label: 'Handyman',
    included: 'ladder work included',
    names: ['Handy Saguaro', 'Fixwise Home Services', 'Two Coyotes Handyman', 'Mesquite Handy Co.', 'Tidy Fix Phoenix', 'Brickyard Handyman', 'Sunset Home Helpers'],
  },
  pest: {
    label: 'Pest control',
    included: '30-day return visit included',
    names: ['Desert Shield Pest', 'Gila Pest Defense', 'Dune Bug Control', 'Copper Canyon Pest', 'Sundown Pest Co.', 'Barrel Cactus Pest', 'Monsoon Pest Pros'],
  },
  landscaping: {
    label: 'Landscaping',
    included: 'haul-away included',
    names: ['Palo Verde Yards', 'Agave Landscape Co.', 'Sagewood Yard Care', 'Ironwood Tree & Yard', 'Creosote Landscapes', 'Desert Willow Gardens', 'Mesa Green Yards'],
  },
};

/** Each Plan task: the job's name (shown on Finding pros and Estimate visits), its trade and the median quote */
const TASK_JOBS: Record<string, { job: string; trade: TradeKey | 'hvac'; price: number }> = {
  'dryer-vent': { job: 'Dryer vent cleaning', trade: 'dryer-vent', price: 129 },
  'hvac-filter': { job: 'HVAC filter change', trade: 'hvac', price: 89 },
  coils: { job: 'AC coil cleaning', trade: 'hvac', price: 149 },
  'pool-basket': { job: 'Pool pump basket cleaning', trade: 'pool', price: 79 },
  gfci: { job: 'GFCI outlet test', trade: 'electrical', price: 145 },
  'flush-wh': { job: 'Water heater flush', trade: 'plumbing', price: 159 },
  'roof-check': { job: 'Roof check-up', trade: 'roof', price: 225 },
  'smoke-test': { job: 'Smoke alarm test', trade: 'handyman', price: 95 },
  'fan-direction': { job: 'Ceiling fan direction switch', trade: 'handyman', price: 85 },
  'irrigation-winter': { job: 'Winter watering schedule', trade: 'irrigation', price: 89 },
  'softener-salt': { job: 'Softener salt top-up', trade: 'plumbing', price: 69 },
  'washer-filter': { job: 'Washer drain filter cleaning', trade: 'appliance', price: 99 },
  'dishwasher-filter': { job: 'Dishwasher filter cleaning', trade: 'appliance', price: 99 },
  'fridge-filter': { job: 'Fridge water filter replacement', trade: 'appliance', price: 89 },
  'garage-rollers': { job: 'Garage door roller lubrication', trade: 'garage', price: 109 },
};

const AC_MEDIAN = 189;
function tradePros(key: TradeKey, job: string, price: number) {
  const t = TRADES[key];
  const make = (o: Outreach, i: number): Outreach => ({
    ...o,
    id: `${key}-${i + 1}`,
    name: t.names[i],
    trade: t.label,
    quote: o.quote && {
      ...o.quote,
      price: Math.round((o.quote.price * price) / AC_MEDIAN),
      covers: `${job} · ${o.quote.covers.split(' · ')[1].replace('capacitor included', t.included)}`,
    },
  });
  return { outreach: outreach.map(make), morePros: morePros.map((o, i) => make(o, outreach.length + i)) };
}

/** The pros for a Plan task (or the AC pros when there's no task, or it's an AC task), and the job's name */
export function prosForTask(taskId: string | null) {
  const j = taskId ? TASK_JOBS[taskId] : undefined;
  if (!j || j.trade === 'hvac') return { outreach, morePros, job: j?.job ?? 'AC repair' };
  return { ...tradePros(j.trade, j.job, j.price), job: j.job };
}

/**
 * Review change (project page): the pros for a saved project: its task's, else the trade its words point to (a dripping
 * shower gets plumbers, not the AC pros)
 */
const WORK_TRADES: [RegExp, TradeKey | 'hvac', number][] = [
  // Appliances first, so "the dishwasher leaks" gets an appliance pro, not a plumber; whole words, so "water pools" isn't a pool
  [/\b(dishwasher|washer|dryer|fridge|refrigerator|freezer|oven|range|stove|microwave|disposal|appliance)s?\b/i, 'appliance', 139],
  [/\b(ac|a\/c|cooling|hvac|furnace|heat pump|thermostat)\b/i, 'hvac', 189],
  [/\b(sprinklers?|irrigation|drip line)\b/i, 'irrigation', 109],
  // Where it is goes before "leaking", so a leaking gutter, roof or pool pump isn't a plumber's
  [/\b(gutters?|downspouts?)\b/i, 'gutters', 160],
  [/\b(roof|shingles?)\b/i, 'roof', 225],
  [/\bgarage\b/i, 'garage', 189],
  [/\b(pool|spa|hot tub)\b/i, 'pool', 99],
  [/\b(shower|faucet|leaks?|leaking|drip|dripping|drains?|toilet|pipes?|water heater|sink|softener)\b/i, 'plumbing', 165],
  [/\bsolar\b/i, 'solar', 290],
  [/\b(outlets?|gfci|lights?|lighting|switch|breaker|wiring|electrical|fans?|ev charger|smoke (alarm|detector)s?)\b/i, 'electrical', 145],
  [/\b(pests?|ants|roach(es)?|termites?|scorpions?|rodents?|mice|rats|bees|wasps)\b/i, 'pest', 115],
  [/\b(trees?|stumps?|branch(es)?)\b/i, 'tree', 380],
  [/\b(security|cameras?|doorbell|alarms?|smart (home|locks?))\b/i, 'security', 210],
  [/\b(locks?|deadbolts?|rekey\w*|locksmith|locked out)\b/i, 'locksmith', 130],
  [/\b(movers?|moving (house|home|out|in|day|boxes|furniture))\b/i, 'moving', 460],
  [/\b(junk|haul\w*|cleanout)\b/i, 'junk', 170],
  [/\b(remodel\w*|renovat\w*)\b/i, 'remodeling', 4800],
  [/\b(drywall|plaster|sheetrock|hole in the (wall|ceiling))\b/i, 'drywall', 230],
  [/\b(re)?paint\w*\b/i, 'painting', 420],
  [/\b(insulat\w*|attic|drafty?)\b/i, 'insulation', 690],
  [/\b(fences?|fencing|gates?)\b/i, 'fencing', 350],
  [/\b(concrete|driveway|bricks?|masonry|pavers?|block wall|stucco)\b/i, 'concrete', 620],
  [/\b(clean\w*|pressure wash\w*)\b/i, 'cleaning', 180],
  [/\b(floors?|flooring|carpets?|hardwood|laminate|tiles?|grout)\b/i, 'flooring', 540],
  [/\b(cabinets?|trim|baseboards?|deck|carpent\w*)\b/i, 'carpentry', 310],
  [/\b(windows?|doors?|sliders?|glass|screens?)\b/i, 'windows-doors', 240],
  [/\b(landscap\w*|lawn|yard|hedges?|gravel|weeds?)\b/i, 'landscaping', 180],
  [/\b(handyman|shelf|shelves|hinges?|mount|hang)\b/i, 'handyman', 140],
];
const MORE_KINDS = Object.fromEntries(Object.entries(MORE_TRADES).map(([key, t]) => [key, t.kind])) as Record<MoreTrade, string>;
/** The kind of work (_work-kinds.ts) each trade is */
const TRADE_CATEGORY: Record<TradeKey | 'hvac', string> = { ...MORE_KINDS, hvac: 'HVAC', plumbing: 'Plumbing', electrical: 'Electrical', appliance: 'Appliances', roof: 'Roofing', pest: 'Pest control', landscaping: 'Landscaping', irrigation: 'Irrigation', handyman: 'Handyman', garage: 'Garage doors', 'dryer-vent': 'Appliances', pool: 'Pool and spa' };
const CATEGORY_TRADE: Record<string, TradeKey | 'hvac'> = Object.fromEntries(Object.entries(TRADE_CATEGORY).filter(([k]) => k !== 'dryer-vent').map(([k, c]) => [c, k as TradeKey | 'hvac']));
const usualPrice = (t: TradeKey | 'hvac') => WORK_TRADES.find(([, k]) => k === t)?.[2] ?? 140;
const tradeInWords = (words: string) => WORK_TRADES.find(([re]) => re.test(words));
/** Review change (simpler Request Quotes): the kind of work the words point to ('' when they don't say) */
export function categoryForWords(words: string) {
  const found = tradeInWords(words);
  return found ? TRADE_CATEGORY[found[1]] : '';
}
/** `category`: the kind of work picked on the request, which wins over the words when they don't agree */
export function prosForWork(title: string, taskId: string | null, category?: string) {
  const picked = category ? CATEGORY_TRADE[category] : undefined;
  const agrees = (t: TradeKey | 'hvac') => !picked || TRADE_CATEGORY[t] === category;
  if (taskId && TASK_JOBS[taskId] && agrees(TASK_JOBS[taskId].trade)) return prosForTask(taskId);
  const found = tradeInWords(title);
  const [trade, price] = found && agrees(found[1]) ? [found[1], found[2]] : [picked ?? ('handyman' as const), picked ? usualPrice(picked) : 140];
  if (trade === 'hvac') return { outreach, morePros, job: title };
  return { ...tradePros(trade, title, price), job: title };
}

/** Review change (several kinds of work): the pros for each kind picked, taking turns, each pro once */
export function prosForKinds(title: string, taskId: string | null, kinds: string[]) {
  if (kinds.length < 2) return prosForWork(title, taskId, kinds[0]);
  const each = kinds.map((k) => prosForWork(title, taskId, k));
  const turns = <T extends { name: string }>(lists: T[][]) => {
    const all = Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
    return all.filter((o, i) => all.findIndex((x) => x.name === o.name) === i);
  };
  return { ...each[0], outreach: turns(each.map((e) => e.outreach)), morePros: turns(each.map((e) => e.morePros)) };
}

/** The pro with this id, from the task's pros (or the AC pros), including Get more quotes */
export const findPro = (id: string | null, taskId: string | null = null) => {
  const p = prosForTask(taskId);
  return [...p.outreach, ...p.morePros].find((o) => o.id === id);
};

type Crumb = { label: string; to: string };

/**
 * Review change: where a Plan task was opened from, so every page after it (task, New job, Finding pros, the pro,
 * Estimate visits) has a breadcrumb of the real path. From an item's page (?item=<id>, ?items=1 when that came from
 * Systems and appliances): Home / [Your home / Systems and appliances /] <item>; from Home (?from=home): Home; otherwise
 * Plan. `carry` is added to each link so the next page knows too.
 */
export function taskOrigin(params: URLSearchParams) {
  const itemId = params.get('item');
  if (itemId) {
    const item = findHomeItem(itemId);
    const viaList = params.get('items') === '1';
    // Review change: the item lives on My Home (its Appliances tab, the item's pop-up), not under the Dashboard
    const trail: Crumb[] = [
      { label: propertyAddressNow(), to: homeTab('property') },
      { label: 'Appliances', to: homeTab('appliances') },
      { label: item.name, to: itemPath(item.id) },
    ];
    return { parent: 'Properties', parentTo: propertiesPath(), nav: 'house' as const, trail, carry: `&item=${item.id}${viaList ? '&items=1' : ''}` };
  }
  // Review change: a task opened from a property's Tasks tab stays under Property in the menu:
  // Properties / <address> / Tasks / <task> (it showed under Tasks, the all-properties list)
  if (params.get('from') === 'property') {
    const trail: Crumb[] = [
      { label: propertyAddressNow(), to: homeTab('property') },
      { label: 'Tasks', to: homeTab('plan') },
    ];
    return { parent: 'Properties', parentTo: propertiesPath(), nav: 'house' as const, trail, carry: '&from=property' };
  }
  if (params.get('from') === 'home') return { parent: 'Dashboard', parentTo: screenPath('C08'), nav: 'home' as const, trail: [] as Crumb[], carry: '&from=home' };
  // Review change: a saved job opened from My jobs (prototype/ownerJobs.ts) keeps My jobs as its start
  if (params.get('from') === 'jobs') return { parent: 'Quotes', parentTo: `${screenPath('C40')}?view=quotes`, nav: 'quotes' as const, trail: [] as Crumb[], carry: '&from=jobs' };
  return { parent: 'Tasks', parentTo: screenPath('C11'), nav: 'plan' as const, trail: [] as Crumb[], carry: '' };
}

/**
 * Review change: the breadcrumb start for the Finding pros path. From a Plan task: <where the task was opened from> /
 * <task> / New job; from My jobs: My jobs / New job. `search` is passed on to the next page.
 */
/**
 * Review change: "When are you usually home?" on the New job page rides along the job's pages as ?home=mornings,weekends
 * (in jobTrail's search), so Estimate visits offers times that fit and New job keeps them when you go back to it
 */
const HOME_TIME_KEYS = ['mornings', 'afternoons', 'evenings', 'weekends'];
export const homeTimesParam = (params: URLSearchParams) => {
  const picked = (params.get('home') ?? '').split(',');
  return HOME_TIME_KEYS.filter((k) => picked.includes(k));
};
// Review change: the saved job's id (?job=, prototype/ownerJobs.ts) rides along with the home times
const homeCarry = (params: URLSearchParams) => {
  const h = homeTimesParam(params);
  const job = params.get('job');
  return `${h.length ? `&home=${h.join(',')}` : ''}${job ? `&job=${job}` : ''}`;
};

/** Review change: the New job page is opened from My jobs (?from=jobs) or from the Plan page's New job (?from=plan) */
export const isNewJob = (params: URLSearchParams) => params.get('from') === 'jobs' || params.get('from') === 'plan';

export function jobTrail(taskId: string | null, params: URLSearchParams) {
  const t = findPlanTask(taskId);
  if (t) {
    const o = taskOrigin(params);
    const search = `task=${taskId}${o.carry}${homeCarry(params)}`;
    return {
      parent: o.parent,
      parentTo: o.parentTo,
      nav: o.nav,
      trail: [...o.trail, { label: t.title, to: `${screenPath('C12')}?${search}` }, { label: 'Request Quotes', to: `${screenPath('C13')}?${search}` }],
      search,
    };
  }
  // Review change: from the Plan page's New job the trail is Plan / New job / …
  if (params.get('from') === 'plan') {
    const search = `from=plan${homeCarry(params)}`;
    return {
      parent: 'Tasks',
      parentTo: screenPath('C11'),
      nav: 'plan' as const,
      trail: [{ label: 'Request Quotes', to: `${screenPath('C13')}?${search}` }],
      search,
    };
  }
  const search = `from=jobs${homeCarry(params)}`;
  return {
    parent: 'Quotes',
    parentTo: `${screenPath('C40')}?view=quotes`,
    nav: 'quotes' as const,
    trail: [{ label: 'Request Quotes', to: `${screenPath('C13')}?${search}` }],
    search,
  };
}
