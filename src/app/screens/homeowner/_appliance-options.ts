/**
 * Review change: the item types and brands for adding an appliance, shared by Systems and appliances (C05) and the Add
 * Appliance pop-up (_add-appliance-dialog.tsx); moved here from C05.
 */
export const CATEGORIES = ['Water Heater', 'AC / Heat Pump', 'Pool Pump', 'Other'];
// Review change: the web "Care Library" dropdown lists more household appliances (the mobile chips keep the four
// quick picks above)
export const LIBRARY_CATEGORIES = [
  'Water Heater',
  'AC / Heat Pump',
  'Furnace',
  'Evaporative Cooler',
  'Pool Pump',
  'Refrigerator',
  'Freezer',
  'Dishwasher',
  'Range / Oven',
  'Cooktop',
  'Microwave',
  'Range Hood',
  'Garbage Disposal',
  'Washer',
  'Dryer',
  'Water Softener',
  'Water Filtration',
  'Garage Door Opener',
  'Ceiling Fan',
  'Smoke / CO Alarm',
  'Other',
];
/**
 * Review change: the Category list follows the room picked: the items common there (A–Z, then Other). Matched on words in
 * the room's name, so "Hall bath" and "Half bath" are bathrooms; a room that matches none (e.g. Sunroom) gets the whole
 * Care Library list. Some kinds are new to the list (Toilet, Bath exhaust fan, Sump pump, …).
 */
const ROOM_CATEGORIES: [RegExp, string[]][] = [
  [/kitchen/, ['Refrigerator', 'Freezer', 'Dishwasher', 'Range / Oven', 'Cooktop', 'Microwave', 'Range Hood', 'Garbage Disposal', 'Water Filtration', 'Sink and Faucet', 'Smoke / CO Alarm']],
  [/bath/, ['Toilet', 'Sink and Faucet', 'Shower / Tub', 'Bath Exhaust Fan', 'Water Heater']],
  [/laundry/, ['Washer', 'Dryer', 'Water Heater', 'Water Softener', 'Utility Sink']],
  [/garage/, ['Water Heater', 'Washer', 'Dryer', 'Garage Door Opener', 'Water Softener', 'Water Filtration', 'Furnace', 'Freezer', 'Refrigerator']],
  [/basement/, ['Furnace', 'Water Heater', 'Water Softener', 'Water Filtration', 'Sump Pump', 'Washer', 'Dryer', 'Freezer']],
  [/attic/, ['Furnace', 'AC / Heat Pump', 'Attic Fan', 'Smoke / CO Alarm']],
  [/patio|yard|outside|pool|deck/, ['Pool Pump', 'AC / Heat Pump', 'Evaporative Cooler', 'Irrigation Controller', 'Outdoor Lighting', 'Grill']],
  [/bed|living|family|dining|office|den|hall|entry/, ['Ceiling Fan', 'Smoke / CO Alarm', 'Thermostat', 'Fireplace', 'AC / Heat Pump', 'Evaporative Cooler']],
];
export const categoriesFor = (room: string): string[] => {
  const hit = ROOM_CATEGORIES.find(([re]) => re.test(room.toLowerCase()));
  return hit ? [...[...hit[1]].sort((a, b) => a.localeCompare(b)), 'Other'] : LIBRARY_CATEGORIES;
};
/** Review change: every appliance type, for the type dropdown in an appliance's Edit (C23): the Care Library list and
 * the rooms' common items, A–Z (no Other) */
export const ITEM_TYPES = [...new Set([...LIBRARY_CATEGORIES, ...ROOM_CATEGORIES.flatMap(([, list]) => list)])]
  .filter((t) => t !== 'Other')
  .sort((a, b) => a.localeCompare(b));
/** The phone's quick picks: the room's first three common items, then Other (was always Water heater, AC, Pool pump) */
export const quickPicksFor = (room: string): string[] => {
  const hit = ROOM_CATEGORIES.find(([re]) => re.test(room.toLowerCase()));
  return hit ? [...hit[1].slice(0, 3), 'Other'] : CATEGORIES;
};
// Review change: brands across the appliance list (A–Z, Other last); Northline is the sample water heater's brand
export const BRANDS = [
  'A. O. Smith',
  'Bosch',
  'Bradford White',
  'Carrier',
  'Chamberlain',
  'Culligan',
  'Frigidaire',
  'GE Appliances',
  'Goodman',
  'Hayward',
  'Hunter',
  'KitchenAid',
  'Lennox',
  'LG',
  'LiftMaster',
  'Maytag',
  'Northline',
  'Pentair',
  'Rheem',
  'Samsung',
  'Trane',
  'Whirlpool',
  'Other',
];
