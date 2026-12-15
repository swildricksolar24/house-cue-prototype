/**
 * Review change: what a tenant sees on a job's details page (tenant job tracker, C18 ?job=<id>): what was reported (the
 * same fields as Report an issue) and the bids. Bids show the pro, whether their bid is in or they were chosen, their
 * rating and earliest opening: never a price (prices stay with the landlord). Invented sample data for Clara Clayton
 * (1418 E Roosevelt St, Unit A) and Marvin Berry (812 S 4th Ave); a job without an entry shows its title as the report.
 */
export type BidStatus = 'in' | 'waiting' | 'chosen' | 'not-chosen';
type TenantBid = { pro: string; status: BidStatus; opening?: string };
export type TenantJobDetails = {
  description: string;
  room: string;
  category: string;
  attachments: string;
  reported: string;
  /** Quote requests: how many bids the landlord asked for, and when they're due */
  bidsDue?: string;
  bids?: TenantBid[];
  /** Not covered: the landlord's reason */
  reason?: string;
};

export const TENANT_JOB_DETAILS: Record<string, TenantJobDetails> = {
  // Clara Clayton · 1418 E Roosevelt St, Unit A
  sink: { description: 'Water under the kitchen sink; cabinet floor is wet', room: 'Kitchen · sink', category: 'Plumbing', attachments: '3 photos · 1 video', reported: 'Yesterday, 7:10 AM' },
  'shower-drain': { description: 'Shower drains slowly; water rises to my ankles', room: 'Bathroom · shower', category: 'Plumbing', attachments: 'None yet · your landlord asked for a photo', reported: 'Today, 8:15 AM' },
  'window-lock': {
    description: 'Bedroom window latch won’t catch, so the window can’t be locked',
    room: 'Bedroom · window',
    category: 'Locks',
    attachments: '2 photos',
    reported: 'Nov 18',
    bidsDue: 'Nov 22',
    bids: [
      { pro: 'Copper State Locksmith', status: 'in', opening: 'Mon Nov 24' },
      { pro: 'Saguaro Lock & Key', status: 'waiting' },
      { pro: 'Valley Lock Co.', status: 'waiting' },
    ],
  },
  'ra-ceiling-fan': { description: 'Living room ceiling fan wobbles on high speed', room: 'Living room · ceiling fan', category: 'Electrical', attachments: '1 video', reported: '2 days ago' },
  'ra-faucet': {
    description: 'Kitchen faucet is loose and turns when I use it',
    room: 'Kitchen · faucet',
    category: 'Plumbing',
    attachments: '1 photo',
    reported: 'Nov 12',
    bids: [
      { pro: 'Sonoran Plumbing Co.', status: 'chosen', opening: 'Done yesterday' },
      { pro: 'Roadrunner Rooter', status: 'not-chosen' },
    ],
  },
  ac: {
    description: 'Bedroom AC runs but blows warm air',
    room: 'Bedroom · AC',
    category: 'HVAC',
    attachments: '1 photo of the thermostat',
    reported: 'Nov 8',
    bids: [
      { pro: 'Bluequail Air', status: 'chosen', opening: 'Thu Nov 20' },
      { pro: 'Desert Air Co.', status: 'not-chosen' },
      { pro: 'Zephyrline HVAC', status: 'not-chosen' },
    ],
  },
  'ra-front-door': { description: 'Front door sticks at the top and is hard to close', room: 'Entry · front door', category: 'Handyman', attachments: '1 photo', reported: 'Nov 17' },
  'smoke-test': { description: 'Yearly smoke alarm test (set by your landlord)', room: 'Whole unit', category: 'Electrical', attachments: 'None', reported: 'Planned by your landlord' },
  pest: { description: 'Quarterly pest treatment (set by your landlord)', room: 'Whole unit', category: 'Pest control', attachments: 'None', reported: 'Planned by your landlord' },
  'ra-dryer-vent': { description: 'Dryer vent cleaning (set by your landlord)', room: 'Laundry · dryer', category: 'Appliances', attachments: 'None', reported: 'Planned by your landlord' },
  'gutters-roosevelt': { description: 'Gutter cleaning before winter rains (building-wide)', room: 'Outside · gutters', category: 'Upkeep', attachments: 'None', reported: 'Planned by your landlord' },
  'bath-fan': {
    description: 'Bathroom fan is loud and rattles',
    room: 'Bathroom · fan',
    category: 'Electrical',
    attachments: '1 video',
    reported: 'Oct 21',
    bids: [
      { pro: 'Copperwick Pipe Co.', status: 'chosen', opening: 'Fixed Oct 28' },
      { pro: 'Camelback Electric', status: 'not-chosen' },
    ],
  },
  'ra-toilet': { description: 'Toilet keeps running after flushing', room: 'Bathroom · toilet', category: 'Plumbing', attachments: '1 video', reported: 'Sep 24' },
  'ra-repaint': { description: 'Living room walls are scuffed; asked for a repaint', room: 'Living room · walls', category: 'Painting', attachments: '3 photos', reported: 'Sep 10', reason: 'Cosmetic; your landlord repaints at the next turnover.' },
  'history-water-heater': { description: 'Water heater flush (yearly upkeep)', room: 'Utility closet · water heater', category: 'Plumbing', attachments: 'None', reported: 'Planned by your landlord' },
  'history-hvac-filter': { description: 'HVAC filter replaced (routine upkeep)', room: 'Hallway · return vent', category: 'HVAC', attachments: 'None', reported: 'Planned by your landlord' },

  // Review change: the homeowner's past jobs (_tenant-jobs.ts OWNER_PAST_JOBS; homeowner only). Upkeep reads "Your care plan".
  'past-patio-tile': { description: 'Quote to re-tile the back patio; a few tiles are loose and faded', room: 'Back patio · tile', category: 'Tile', attachments: '4 photos', reported: 'Jul 1, 2025' },
  'past-roof-tiles': { description: 'Two cracked tiles on the roof line, found at a photo check-up', room: 'Roof · tile', category: 'Roofing', attachments: '3 photos', reported: 'Jun 12, 2025' },
  'past-drip-line': { description: 'Drip line split by the back bed; water pooling against the wall', room: 'Back yard · irrigation', category: 'Irrigation', attachments: '2 photos', reported: 'Jun 20, 2025' },
  'past-garage-tuneup': { description: 'Garage door springs and rollers tuned (yearly upkeep)', room: 'Garage · door opener', category: 'Garage doors', attachments: 'None', reported: 'Planned by your landlord' },
  'past-ac-tuneup': { description: 'AC tune-up before summer (yearly upkeep)', room: 'Side yard · AC / heat pump', category: 'HVAC', attachments: 'None', reported: 'Planned by your landlord' },
  'past-pool-motor': { description: 'Pool pump hums but won’t start; the seal is leaking', room: 'Back yard · pool pump', category: 'Pool', attachments: '1 video', reported: 'Feb 3, 2025' },
  'past-water-heater-flush': { description: 'Water heater tank flush (yearly upkeep)', room: 'Garage · water heater', category: 'Plumbing', attachments: 'None', reported: 'Planned by your landlord' },
  'past-dryer-vent': { description: 'Vent hose crushed behind the dryer; clothes take two cycles to dry', room: 'Laundry · dryer vent', category: 'Duct cleaning', attachments: '1 photo', reported: 'Sep 30, 2024' },
  'past-softener-service': { description: 'Resin bed serviced and hardness tested (yearly upkeep)', room: 'Garage · water softener', category: 'Water treatment', attachments: 'None', reported: 'Planned by your landlord' },
  'past-dishwasher-gasket': { description: 'Water leaking from the bottom of the dishwasher door', room: 'Kitchen · dishwasher', category: 'Appliances', attachments: '2 photos', reported: 'May 1, 2024' },
  'past-ice-maker': { description: 'Ice maker stopped making ice', room: 'Kitchen · refrigerator', category: 'Appliances', attachments: '1 photo', reported: 'Jan 9, 2024' },

  // Marvin Berry · 812 S 4th Ave
  'water-heater': { description: 'No hot water; the water heater pilot light is out', room: 'Garage · water heater', category: 'Plumbing', attachments: '2 photos', reported: 'Yesterday' },
  'ac-filter-fourth': { description: 'AC filter replacement (routine upkeep)', room: 'Hallway · return vent', category: 'HVAC', attachments: 'None', reported: 'Planned by your landlord' },
  '4th-hvac-tuneup': { description: 'Annual HVAC tune-up before winter', room: 'Whole home · HVAC', category: 'HVAC', attachments: 'None', reported: 'Planned by your landlord' },
  '4th-water-heater-flush': { description: 'Water heater flush (yearly upkeep)', room: 'Garage · water heater', category: 'Plumbing', attachments: 'None', reported: 'Planned by your landlord' },
  '4th-termite': { description: 'Termite inspection (yearly)', room: 'Whole home', category: 'Pest control', attachments: 'None', reported: 'Planned by your landlord' },
  '4th-garage-remote': { description: 'Garage door remote stopped opening the door; new batteries didn’t help', room: 'Garage · door opener', category: 'Handyman', attachments: '1 photo', reported: '5 hours ago' },
  '4th-patio-light': {
    description: 'Patio light flickers and sometimes won’t turn on',
    room: 'Back patio · light',
    category: 'Electrical',
    attachments: '1 video',
    reported: 'Nov 26',
    bidsDue: 'Dec 3',
    bids: [
      { pro: 'Camelback Electric', status: 'in', opening: 'Thu Dec 4' },
      { pro: 'Mesa Spark Electrical', status: 'in', opening: 'Fri Dec 5' },
      { pro: 'Saguaro Electric', status: 'waiting' },
    ],
  },
  '4th-gate-latch': { description: 'Back gate latch broke; the gate swings open', room: 'Back yard · gate', category: 'Handyman', attachments: '2 photos', reported: 'Nov 24' },
  'smoke-battery': { description: 'Smoke alarm in the hallway chirps every minute', room: 'Hallway · smoke alarm', category: 'Electrical', attachments: '1 video', reported: 'Nov 10' },
  '4th-cooler': { description: 'Swamp cooler winterized (seasonal upkeep)', room: 'Roof · swamp cooler', category: 'HVAC', attachments: 'None', reported: 'Planned by your landlord' },
  '4th-dishwasher-seal': { description: 'Dishwasher leaks a little at the door', room: 'Kitchen · dishwasher', category: 'Appliances', attachments: '1 photo', reported: 'Sep 26' },
  '4th-roof-inspection': { description: 'Roof inspection after monsoon season', room: 'Roof', category: 'Roofing', attachments: 'None', reported: 'Planned by your landlord' },

  // Review change: the second job for each status (Clara)
  'ra-furnace-filter': { description: 'Furnace filter replacement (routine upkeep)', room: 'Hallway · return vent', category: 'HVAC', attachments: 'None', reported: 'Planned by your landlord' },
  'ra-disposal': {
    description: 'Garbage disposal hums but doesn’t spin',
    room: 'Kitchen · disposal',
    category: 'Appliances',
    attachments: '1 video',
    reported: 'Nov 19',
    bids: [
      { pro: 'Saguaro Appliance Repair', status: 'chosen', opening: 'On site now' },
      { pro: 'Roadrunner Rooter', status: 'not-chosen' },
    ],
  },
  'ra-outlet': { description: 'Hallway outlet is loose in the wall and the plug falls out', room: 'Hallway · outlet', category: 'Electrical', attachments: 'None yet · your landlord asked for a photo', reported: 'Yesterday' },
  'ra-closet-door': { description: 'Bedroom closet door came off its track', room: 'Bedroom · closet', category: 'Handyman', attachments: '1 photo', reported: 'Nov 20' },
  'ra-patio-door': {
    description: 'Patio sliding door sticks and is hard to open',
    room: 'Living room · patio door',
    category: 'Handyman',
    attachments: '1 video',
    reported: 'Nov 19',
    bidsDue: 'Nov 25',
    bids: [
      { pro: 'Valley Fix-It', status: 'in', opening: 'Wed Nov 26' },
      { pro: 'Copper State Locksmith', status: 'in', opening: 'Fri Nov 28' },
      { pro: 'Desert Door & Glass', status: 'waiting' },
    ],
  },
  'ra-bedroom-fan': { description: 'Asked for a ceiling fan in the bedroom', room: 'Bedroom · ceiling', category: 'Electrical', attachments: 'None', reported: 'Sep 29', reason: 'An upgrade, not a repair. Ask your landlord about it at renewal.' },

  // Review change: the second job for each status (Marvin)
  '4th-smoke-detector': { description: 'Bedroom smoke detector is past its replace-by date', room: 'Bedroom · smoke detector', category: 'Electrical', attachments: '1 photo', reported: 'Nov 21' },
  '4th-dryer-vent': { description: 'Dryer vent cleaning (routine upkeep)', room: 'Laundry · dryer', category: 'Appliances', attachments: 'None', reported: 'Planned by your landlord' },
  '4th-cabinet-hinge': { description: 'Kitchen cabinet door hangs off one hinge', room: 'Kitchen · cabinet', category: 'Handyman', attachments: '1 photo', reported: 'Nov 25' },
  '4th-tile': { description: 'A bathroom floor tile cracked near the tub', room: 'Bathroom · floor', category: 'Handyman', attachments: '2 photos', reported: 'Yesterday' },
  '4th-fence': {
    description: 'Several fence boards are loose along the side yard',
    room: 'Side yard · fence',
    category: 'Handyman',
    attachments: '3 photos',
    reported: 'Nov 27',
    bidsDue: 'Dec 5',
    bids: [
      { pro: 'Valley Fix-It', status: 'in', opening: 'Mon Dec 8' },
      { pro: 'Desert Door & Glass', status: 'waiting' },
      { pro: 'Saguaro Fence Co.', status: 'waiting' },
    ],
  },
};
