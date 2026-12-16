import type { PlanTaskDetail } from '../../data/sample';
import type { TaskIconKind } from './_task-icon';
import { counterCareLabel, loadRooms, type Room, type RoomMaterials } from './_rooms';

/**
 * Review change: upkeep for a room's materials, not only its appliances: sealing tile grout and stone, refinishing wood
 * floors, deep cleaning carpet, repainting, checking window seals, sealing or oiling counters and recaulking the tub.
 * Worked out from what's filled in on the room's Materials tab (the material and the date it was last done, or put in),
 * so they're on Plan (C11), the room's Upcoming tab (C64) and open as tasks (C12, and from there the DIY coach and Hire
 * a pro, findPlanTask in _saved-tasks.ts). Not a screen.
 *
 * Only what falls inside the plan (November 2026 to April 2027) is listed, like the rest of Plan: a task that's due
 * later isn't upcoming yet, and one that's past due shows in November as Overdue.
 */

/** The plan's months, the same as Plan's (C11): November and December 2026, then January to April 2027 */
const PLAN: { month: string; year: number; index: number }[] = [
  { month: 'November', year: 2026, index: 10 },
  { month: 'December', year: 2026, index: 11 },
  { month: 'January', year: 2027, index: 0 },
  { month: 'February', year: 2027, index: 1 },
  { month: 'March', year: 2027, index: 2 },
  { month: 'April', year: 2027, index: 3 },
];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Months counted from year 0, so dates compare as numbers */
const monthNo = (year: number, index: number) => year * 12 + index;
const NOW = monthNo(2026, 10);
const END = monthNo(2027, 3);

/** "Mar 2019", "March 2019" or "2019" (taken as January) → a month number; anything else → null */
function parseMonth(text?: string): number | null {
  if (!text) return null;
  const year = text.match(/\b(19|20)\d{2}\b/)?.[0];
  if (!year) return null;
  const mon = SHORT.findIndex((m) => text.toLowerCase().includes(m.toLowerCase()));
  return monthNo(Number(year), mon < 0 ? 0 : mon);
}
const monthText = (n: number) => `${SHORT[n % 12]} ${Math.floor(n / 12)}`;

type Rule = {
  key: string;
  /** Whether the room's materials call for it */
  applies: (m: RoomMaterials) => boolean;
  /** Months between one and the next */
  every: number;
  /** The date it was last done (a "last …" field: it can be overdue) */
  last?: (m: RoomMaterials) => string | undefined;
  /** The date the material was put in (used when there's no last date: the next one after it, never overdue) */
  since?: (m: RoomMaterials) => string | undefined;
  /** What it's for: the room's part and its material, e.g. "Floors · Porcelain tile" */
  part: (m: RoomMaterials) => string;
  icon: TaskIconKind;
  detail: (m: RoomMaterials, room: Room) => Omit<PlanTaskDetail, 'item' | 'due' | 'overdue'>;
};

const tile = (f?: string) => f === 'Ceramic tile' || f === 'Porcelain tile';
const floorsPart = (m: RoomMaterials) => `Floors · ${m.flooring}`;
const floorLast = (m: RoomMaterials) => m.floorCare;
const floorSince = (m: RoomMaterials) => m.floorInstalled;

const RULES: Rule[] = [
  {
    key: 'grout',
    applies: (m) => tile(m.flooring),
    every: 12,
    last: floorLast,
    since: floorSince,
    part: floorsPart,
    icon: 'tile',
    detail: (_, r) => ({
      title: 'Seal the floor grout',
      kind: 'DIY',
      camera: 'tile floor grout lines',
      time: 'About 1 hour, plus a day to dry',
      cost: '$15–$25 for grout sealer',
      part: { name: 'Penetrating grout sealer, 16 oz', price: 'about $18' },
      steps: [
        `Sweep and mop the ${r.name.toLowerCase()} floor, then let it dry fully.`,
        'Scrub any stained grout lines with a grout brush and a little cleaner.',
        'Brush the sealer along the grout lines; wipe any off the tile within 5 minutes.',
        'Keep off the floor for a few hours and let it cure for a day before mopping.',
      ],
      safety: `Open a window and keep pets out of the ${r.name.toLowerCase()} while the sealer dries.`,
    }),
  },
  {
    key: 'stone',
    applies: (m) => m.flooring === 'Natural stone',
    every: 12,
    last: floorLast,
    since: floorSince,
    part: floorsPart,
    icon: 'tile',
    detail: () => ({
      title: 'Seal the stone floor',
      kind: 'DIY',
      camera: 'stone floor',
      time: 'About 2 hours, plus a day to dry',
      cost: '$30–$50 for stone sealer',
      steps: ['Clean the floor with a stone-safe cleaner (no vinegar).', 'Apply the sealer in thin coats with a lint-free pad.', 'Buff off what the stone doesn’t soak up after 10 minutes.', 'Let it cure for a day before walking on it in shoes.'],
      safety: 'Ventilate the room and wear gloves; keep pets off the floor until it cures.',
    }),
  },
  {
    key: 'wood',
    applies: (m) => m.flooring === 'Hardwood' || m.flooring === 'Engineered wood',
    every: 48,
    last: floorLast,
    since: floorSince,
    part: floorsPart,
    icon: 'wrench',
    detail: (m) => ({
      title: `Recoat the ${m.flooring === 'Hardwood' ? 'hardwood' : 'wood'} floor`,
      kind: 'Pro',
      camera: 'wood floor finish',
      time: 'A day for the pro, then 24 hours before furniture goes back',
      cost: '$3–$5 a sq ft',
      steps: ['A pro screens (lightly sands) the old finish.', 'They vacuum and tack the floor so no dust is left.', 'They lay a fresh coat of finish.', 'Keep off it in socks for a day; furniture back after 2 days.'],
      safety: 'Stay out of the room while the finish dries and keep the windows open.',
    }),
  },
  {
    key: 'carpet',
    applies: (m) => m.flooring === 'Carpet',
    every: 12,
    last: floorLast,
    since: floorSince,
    part: floorsPart,
    icon: 'wrench',
    detail: () => ({
      title: 'Deep clean the carpet',
      kind: 'Pro',
      camera: 'carpet',
      time: 'About 1 hour, then 6–8 hours to dry',
      cost: '$100–$200 a room',
      steps: ['Clear small furniture and anything on the floor.', 'A pro hot-water extracts the carpet and treats stains.', 'Run a fan and keep off it until it’s dry.'],
      safety: 'Keep children and pets off the damp carpet.',
    }),
  },
  {
    key: 'concrete',
    applies: (m) => m.flooring === 'Concrete' || m.flooring === 'Pavers',
    every: 36,
    last: floorLast,
    since: floorSince,
    part: floorsPart,
    icon: 'garage',
    detail: (m) => ({
      title: m.flooring === 'Pavers' ? 'Reseal the pavers' : 'Seal the concrete floor',
      kind: 'DIY',
      camera: m.flooring === 'Pavers' ? 'pavers' : 'concrete floor',
      time: 'Half a day, plus a day to dry',
      cost: '$40–$80 for sealer',
      steps: ['Move everything off the floor and sweep it.', 'Clean oil spots with a degreaser and rinse.', 'Roll on the sealer in thin, even coats.', 'Keep cars and feet off it for a day.'],
      safety: 'Ventilate well and wear gloves and eye protection.',
    }),
  },
  {
    key: 'epoxy',
    applies: (m) => m.flooring === 'Epoxy',
    every: 60,
    last: floorLast,
    since: floorSince,
    part: floorsPart,
    icon: 'garage',
    detail: () => ({
      title: 'Recoat the epoxy floor',
      kind: 'Pro',
      camera: 'epoxy floor',
      time: '1–2 days',
      cost: '$3–$7 a sq ft',
      steps: ['A pro grinds the old coat to roughen it.', 'They repair chips and cracks.', 'They roll on a new top coat.', 'Keep off it for a day and cars off it for 3 days.'],
      safety: 'Stay out of the space while it cures; the fumes are strong.',
    }),
  },
  {
    key: 'paint',
    applies: (m) => !!m.walls,
    every: 84,
    last: (m) => m.wallsPainted,
    part: (m) => `Walls · ${m.walls}`,
    icon: 'wrench',
    detail: (m, r) => ({
      title: 'Repaint the walls',
      kind: 'Pro',
      camera: 'painted wall',
      time: '1–2 days for a room',
      cost: '$400–$900 a room',
      steps: [`The pro matches your colour (${m.walls}).`, 'They patch nail holes and scuffs.', 'They tape, cut in and roll two coats.', `The ${r.name.toLowerCase()} is ready to use the same evening.`],
      safety: 'Ask for low-VOC paint and keep the room aired out for a day.',
    }),
  },
  {
    key: 'windows',
    applies: (m) => !!m.windows && m.windows !== 'None',
    every: 12,
    since: (m) => m.windowsInstalled,
    part: (m) => `Windows · ${m.windows}`,
    icon: 'wrench',
    detail: (_, r) => ({
      title: 'Check the window seals and caulk',
      kind: 'DIY',
      camera: 'window frame and caulk',
      time: 'About 15 minutes',
      cost: '$0–$10 for caulk',
      steps: [`Look along each ${r.name.toLowerCase()} window frame for cracked or missing caulk.`, 'Check for fog between the panes (a failed seal).', 'Open and close each window; clean the tracks.', 'Recaulk any gaps on a dry day.'],
      safety: 'Use a sturdy step stool for high windows.',
    }),
  },
  {
    key: 'counters',
    applies: (m) => !!counterCareLabel(m.countertops),
    every: 12,
    last: (m) => m.countertopCare,
    part: (m) => `Countertops · ${m.countertops}`,
    icon: 'cabinet',
    detail: (m) =>
      m.countertops === 'Butcher block'
        ? {
            title: 'Oil the butcher block counters',
            kind: 'DIY',
            camera: 'butcher block counter',
            time: 'About 20 minutes, plus overnight',
            cost: '$10–$15 for food-safe oil',
            steps: ['Clear and clean the counters; let them dry.', 'Wipe on a thin coat of food-safe mineral oil.', 'Leave it overnight, then wipe off the extra.'],
            safety: 'Throw oily rags out flat to dry; balled up, they can catch fire.',
          }
        : {
            title: 'Seal the countertops',
            kind: 'DIY',
            camera: 'stone countertop',
            time: 'About 30 minutes',
            cost: '$15–$25 for stone sealer',
            steps: ['Drip a little water on the counter: if it soaks in within 10 minutes, it’s time to seal.', 'Clean and dry the counters.', 'Spray the sealer, leave it a few minutes, and buff it off.', 'Keep it dry for a day.'],
            safety: 'Open a window while you work.',
          },
  },
  {
    key: 'caulk',
    applies: (m) => !!m.tubShower,
    every: 12,
    last: (m) => m.tubShowerCaulked,
    part: (m) => `Tub and Shower · ${m.tubShower}`,
    icon: 'bathtub',
    detail: (m) => ({
      title: m.tubShower === 'Tile' ? 'Recaulk the tub and seal the shower grout' : 'Recaulk the tub and shower',
      kind: 'DIY',
      camera: 'tub caulk line',
      time: 'About 1 hour, plus a day to dry',
      cost: '$10–$25 for caulk and sealer',
      part: { name: '100% silicone kitchen and bath caulk', price: 'about $9' },
      steps: ['Cut out the old caulk with a utility knife and scraper.', 'Clean the joint with rubbing alcohol and let it dry.', 'Run a new bead of silicone and smooth it with a wet finger.', ...(m.tubShower === 'Tile' ? ['Brush grout sealer along the shower’s grout lines.'] : []), 'Don’t use the shower for a day.'],
      safety: 'Open a window or run the fan; wear gloves for the sealer.',
    }),
  },
];

export type MaterialTask = { id: string; room: Room; part: string; icon: TaskIconKind; detail: PlanTaskDetail; month: string; day: number; overdue: boolean };

/** One rule for one room: when it's next due, or nothing when that's outside the plan or there's no date to go on */
function taskFor(rule: Rule, room: Room): MaterialTask | null {
  const m = room.materials;
  if (!rule.applies(m)) return null;
  const last = parseMonth(rule.last?.(m));
  const since = parseMonth(rule.since?.(m));
  let due: number;
  if (last !== null) due = last + rule.every;
  else if (since !== null) {
    // From when it was put in: the next one on or after this month
    due = since + rule.every;
    while (due < NOW) due += rule.every;
  } else if (rule.every <= 12) due = monthNo(2027, 0);
  // A yearly one with no date to go on: mid-January, like a new item's yearly check
  else return null;
  if (due > END) return null;
  const overdue = due < NOW;
  const slot = overdue ? PLAN[0] : PLAN.find((p) => monthNo(p.year, p.index) === due)!;
  const every = rule.every % 12 === 0 ? `every ${rule.every / 12 === 1 ? '12 months' : `${rule.every / 12} years`}` : `every ${rule.every} months`;
  const when = overdue ? `Overdue since ${monthText(due)}` : `${SHORT[slot.index]} 15`;
  return {
    id: `room-${room.id}~${rule.key}`,
    room,
    part: rule.part(m),
    icon: rule.icon,
    detail: { ...rule.detail(m, room), item: `${room.name} · ${rule.part(m)}`, due: `${when} · ${every}`, overdue },
    month: slot.month,
    day: overdue ? 1 : 15,
    overdue,
  };
}

/** Every room's material upkeep inside the plan, for this homeowner (the new homeowner or the sample one) */
export const materialTasks = (fresh: boolean): MaterialTask[] =>
  loadRooms(fresh).flatMap((r) => RULES.map((rule) => taskFor(rule, r)).filter((t): t is MaterialTask => !!t));

/** Plan's System column for a material task: the room and the part, e.g. "Kitchen floors", "Hall bath tub and shower" */
export const materialWhat = (t: MaterialTask) => `${t.room.name} ${t.part.split(' · ')[0].toLowerCase()}`;

/** One room's */
export const roomMaterialTasks = (room: Room, fresh: boolean) => materialTasks(fresh).filter((t) => t.room.id === room.id);
