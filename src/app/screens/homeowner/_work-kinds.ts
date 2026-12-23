/**
 * Review change: every kind of work a homeowner can ask for, in one list: the chips on Request Quotes, Add Project and
 * Edit, the vendors' trades in Search Vendors, and which words point to each. Anything else is Other, in your own words.
 */
export const OTHER_KIND = 'Other';
/** The ten asked for most, shown first; the rest and Other are under More (_kind-chips.tsx) */
export const COMMON_KINDS = ['Plumbing', 'HVAC', 'Electrical', 'Appliances', 'Handyman', 'Roofing', 'Painting', 'Cleaning', 'Landscaping', 'Pest control'];
export const WORK_KINDS = [
  ...COMMON_KINDS,
  'Gutters',
  'Drywall',
  'Flooring',
  'Carpentry',
  'Windows and doors',
  'Garage doors',
  'Locksmith',
  'Tree service',
  'Irrigation',
  'Pool and spa',
  'Fencing',
  'Concrete and masonry',
  'Insulation',
  'Remodeling',
  'Solar',
  'Security and smart home',
  'Junk removal',
  'Moving',
];

/** What vendors of each kind usually do, for Search Vendors */
export const KIND_SERVICES: Record<string, string> = {
  Plumbing: 'Leaks, drains, water heaters',
  HVAC: 'AC repair, tune-ups, heat pumps',
  Electrical: 'Outlets, lighting, panels',
  Appliances: 'Kitchen and laundry repairs',
  Handyman: 'Shelves, mounting, small jobs',
  Roofing: 'Roof repairs, tile, leaks',
  Gutters: 'Cleaning, repairs, new gutters',
  Painting: 'Rooms, exteriors, trim',
  Drywall: 'Patches, texture, new walls',
  Flooring: 'Tile, wood, carpet, repairs',
  Carpentry: 'Cabinets, trim, decks',
  'Windows and doors': 'Glass, sliders, screens, frames',
  'Garage doors': 'Springs, openers, tracks',
  Locksmith: 'Rekeying, new locks, lockouts',
  'Pest control': 'Scorpions, termites, regular service',
  Cleaning: 'Deep cleans, windows, pressure washing',
  Landscaping: 'Yard care, gravel, planting',
  'Tree service': 'Trimming, removal, stumps',
  Irrigation: 'Sprinklers, drip lines, timers',
  'Pool and spa': 'Pumps, filters, weekly care',
  Fencing: 'Repairs, gates, new fences',
  'Concrete and masonry': 'Driveways, block walls, pavers',
  Insulation: 'Attics, walls, draft sealing',
  Remodeling: 'Kitchens, baths, additions',
  Solar: 'Panels, batteries, repairs',
  'Security and smart home': 'Cameras, alarms, smart locks',
  'Junk removal': 'Haul-away, cleanouts',
  Moving: 'Local moves, packing, heavy items',
};

/** The one a vendor's trade, or what someone typed, belongs to ('' when it's none of them) */
export function kindOfTrade(trade?: string) {
  const t = (trade ?? '').trim().toLowerCase();
  if (!t) return '';
  const same = WORK_KINDS.find((k) => k.toLowerCase() === t);
  if (same) return same;
  if (/hvac|heating|cooling|duct/.test(t)) return 'HVAC';
  if (/pool|spa\b/.test(t)) return 'Pool and spa';
  if (/garage/.test(t)) return 'Garage doors';
  if (/lock/.test(t)) return 'Locksmith';
  if (/doors|windows/.test(t)) return 'Windows and doors';
  if (/appliance|dryer vent/.test(t)) return 'Appliances';
  if (/water treatment/.test(t)) return 'Plumbing';
  return '';
}

/** Other, in your own words: "chimney sweep, wells" is two kinds; one that's on the list is that one */
export const ownKinds = (text?: string) => [
  ...new Set(
    (text ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => WORK_KINDS.find((k) => k.toLowerCase() === x.toLowerCase()) ?? x.charAt(0).toUpperCase() + x.slice(1)),
  ),
];
