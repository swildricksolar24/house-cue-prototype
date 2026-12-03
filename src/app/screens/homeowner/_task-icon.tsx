import type { ReactNode } from 'react';

/**
 * Review change: an icon for each Plan task (C11), drawn for the task's appliance instead of the generic "tasks" icon.
 * The HC icon set has none of these, so they're simple 24px outline drawings (currentColor), in the same style as the
 * room and device icons (_c63-room-icon.tsx, _c46-device-icon.tsx). Shown in TaskRow's tile via `customIcon`.
 * Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 */
export type TaskIconKind =
  | 'dryer' | 'hvac-filter' | 'ac-unit' | 'pool' | 'outlet' | 'water-heater' | 'roof'
  // Review change: more kinds for the jobs in Requests and visits (see jobIconKind)
  | 'smoke-alarm' | 'gate' | 'cabinet' | 'garage' | 'light' | 'tile' | 'faucet' | 'sprinkler' | 'bathtub' | 'gutter'
  | 'alert' | 'wrench'
  // Review change: kinds for the home's appliances (Systems and appliances list, data/sample.ts homeItems)
  | 'fridge' | 'dishwasher' | 'fan';

const PATHS: Record<TaskIconKind, ReactNode> = {
  // Dryer: front-loading drum with controls on top
  dryer: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M5 7h14M8 5h.01M11 5h.01" />
      <circle cx="12" cy="14" r="4" />
    </>
  ),
  // Air filter: a frame with pleats
  'hvac-filter': (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 4v16M12 4v16M16 4v16" />
    </>
  ),
  // AC condenser: a box with a fan
  'ac-unit': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="12" cy="12" r="5" />
      <path d="M12 7v10M7 12h10" />
    </>
  ),
  // Pool: ladder over water
  pool: (
    <>
      <path d="M8 14V5.5a1.5 1.5 0 0 1 3 0M14 14V5.5a1.5 1.5 0 0 1 3 0M8 9h6" />
      <path d="M3 17c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1M3 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    </>
  ),
  // Outlet: a wall plate with two slots and a ground
  outlet: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M10 8v2.5M14 8v2.5M12 15v1" />
    </>
  ),
  // Water heater: a tank with a flame
  'water-heater': (
    <>
      <rect x="6" y="3" width="12" height="16" rx="3" />
      <path d="M9 21h6M12 8.5c1.2 1.4 2 2.4 2 3.5a2 2 0 0 1-4 0c0-1.1.8-2.1 2-3.5Z" />
    </>
  ),
  // Smoke alarm: a round detector with a centre light and vents
  'smoke-alarm': (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2" />
      <path d="M7.5 8.5h.01M16.5 8.5h.01M7.5 15.5h.01M16.5 15.5h.01" />
    </>
  ),
  // Gate / fence: pickets with a rail
  gate: (
    <>
      <path d="M5 20V7l2-2 2 2v13M15 20V7l2-2 2 2v13M3 10h18M3 16h18" />
    </>
  ),
  // Cabinet: two doors with handles
  cabinet: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M12 4v16M10 11v2M14 11v2" />
    </>
  ),
  // Garage door: a house front with door panels
  garage: (
    <>
      <path d="M3 10 12 4l9 6v10H3Z" />
      <path d="M7 20v-8h10v8M7 15h10M7 17.5h10" />
    </>
  ),
  // Light: a bulb
  light: (
    <>
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
    </>
  ),
  // Floor tile: a grid with a crack
  tile: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M12 3v18M3 12h18M14.5 14l1.5 2-1.5 1.5 1.5 2" />
    </>
  ),
  // Faucet: a tap with a drop
  faucet: (
    <>
      <path d="M4 10h9a3 3 0 0 1 3 3v1M4 7v6M8 7V5h3" />
      <path d="M16 18c0 1-.7 2-1.5 2S13 19 13 18c0-.9.8-1.9 1.5-3 .7 1.1 1.5 2.1 1.5 3Z" />
    </>
  ),
  // Sprinkler: a head spraying water
  sprinkler: (
    <>
      <path d="M12 21v-7M9 21h6M10 14h4" />
      <path d="M12 10V9M8 9 7 8M16 9l1-1M5 12H4M20 12h-1M12 6V5" />
    </>
  ),
  // Bathtub: a tub on feet with a tap
  bathtub: (
    <>
      <path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2ZM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2" />
    </>
  ),
  // Gutter: a roof edge with a gutter and drop
  gutter: (
    <>
      <path d="M2 10 12 4l10 6M4 11h16v2H4ZM18 13v6" />
      <path d="M18 21h.01" />
    </>
  ),
  // Emergency: a warning triangle
  alert: (
    <>
      <path d="M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4M12 17h.01" />
    </>
  ),
  // Any other repair: a wrench
  wrench: (
    <>
      <path d="M14.7 6.3a4 4 0 0 0 5 5L21 10a5.5 5.5 0 0 1-7.6 6.2L7 22.6a2 2 0 0 1-2.8-2.8l6.4-6.4A5.5 5.5 0 0 1 16.8 5.6Z" />
    </>
  ),
  // Refrigerator: a tall box with the freezer door on top
  fridge: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <path d="M6 9.5h12M9 5.5v1.5M9 12.5v3" />
    </>
  ),
  // Dishwasher: a box with a control strip and racks
  dishwasher: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M4 7h16M8 5h.01M16 5h4M7 12h10M7 16h10" />
    </>
  ),
  // Ceiling fan: a hub with three blades
  fan: (
    <>
      <path d="M12 3v3" />
      <circle cx="12" cy="9" r="1.5" />
      <path d="M10.5 9H4a1.5 1.5 0 0 0 0 3h6M13.5 9H20a1.5 1.5 0 0 1 0 3h-6M12 10.5V19a1.5 1.5 0 0 0 3 0v-7" />
    </>
  ),
  // Roof: a roof line over the house
  roof: (
    <>
      <path d="M2 12.5 12 4l10 8.5" />
      <path d="M5 10.5V20h14v-9.5M10 20v-5h4v5" />
    </>
  ),
};

export function TaskIcon({ kind }: { kind: TaskIconKind }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[kind]}
    </svg>
  );
}

/**
 * Review change: an icon for a job, picked from words in its title (Requests and visits, _tenant-jobs-list.tsx), e.g.
 * "Water heater pilot out" → water heater, "Patio light flickering" → light. Anything else gets a wrench.
 */
const JOB_ICON_WORDS: [RegExp, TaskIconKind][] = [
  [/emergency/i, 'alert'],
  [/water heater/i, 'water-heater'],
  [/smoke|alarm|detector/i, 'smoke-alarm'],
  [/filter/i, 'hvac-filter'],
  [/hvac|\bac\b|\bair\b|furnace|condenser/i, 'ac-unit'],
  [/dryer/i, 'dryer'],
  [/garage/i, 'garage'],
  [/gate|fence|latch/i, 'gate'],
  [/cabinet|drawer|door/i, 'cabinet'],
  [/light|lamp|bulb/i, 'light'],
  [/outlet|gfci|electric|switch|breaker/i, 'outlet'],
  [/tile|floor/i, 'tile'],
  [/tub|caulk|shower/i, 'bathtub'],
  [/sprinkler|irrigation/i, 'sprinkler'],
  [/gutter/i, 'gutter'],
  [/roof/i, 'roof'],
  [/pool/i, 'pool'],
  [/leak|faucet|sink|toilet|pipe|drain|water/i, 'faucet'],
];
export const jobIconKind = (title: string): TaskIconKind => JOB_ICON_WORDS.find(([re]) => re.test(title))?.[1] ?? 'wrench';
