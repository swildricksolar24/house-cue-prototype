import { getNickname, setNickname } from '../../prototype/homeNickname';
import { loadJson, saveJson } from '../../prototype/store';
import type { SavedHome } from './_onboarding';

/**
 * Review change: what the Home page (C95) keeps for each home, for the tab: its property details (Property tab) and how
 * the agent should handle the home (Settings tab). Rooms, appliances and documents keep their own stores (_rooms.ts,
 * _items.ts, C24). The new homeowner's are cleared with their other keys (prototype/newUser.ts). Not a screen (the
 * registry only picks up <CODE>-<slug>.tsx files).
 */

export type PropertyInfo = {
  /** Review change: shown in place of the address under page titles when set (prototype/homeNickname.ts) */
  nickname: string;
  street: string;
  /** Review change: a second address line (apartment, suite or unit), optional */
  street2: string;
  city: string;
  state: string;
  zip: string;
  homeType: string;
  yearBuilt: string;
  stories: string;
  /** Review change: Outside Construction and Roof Type are multi-select (a home can be stucco and stone, tile and foam) */
  exterior: string[];
  roof: string[];
  /** Review change: what "Other" is, typed in the field that opens when Other is picked */
  exteriorOther: string;
  roofOther: string;
  foundation: string;
  livingArea: string;
  lotSize: string;
  bedrooms: string;
  bathrooms: string;
  garage: string;
  pool: string;
  /** Review change: who provides each utility (UTILITIES below); Solar System, Battery Backup and Generator are Yes or No */
  electric: string;
  gas: string;
  water: string;
  sewer: string;
  internet: string;
  landline: string;
  security: string;
  solar: string;
  battery: string;
  generator: string;
  hoa: string;
  /** Review change: when HOA is Yes, the community and who to contact there (the contact details are optional) */
  hoaName: string;
  hoaContact: string;
  hoaEmail: string;
  hoaPhone: string;
};

const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }));
/** The chip choice that opens a field to type in */
export const OTHER = 'Other';
/** Review change: chip options A–Z, Other always last */
const chipOpts = (list: string[]) => opts([...[...list].sort((a, b) => a.localeCompare(b)), OTHER]);
export const PROPERTY_OPTIONS = {
  homeType: opts(['Single-family', 'Townhouse', 'Condo', 'Manufactured home', 'Duplex or multi-family']),
  stories: opts(['1', '2', '3 or more', 'Split-level']),
  exterior: chipOpts(['Stucco', 'Brick', 'Concrete Block', 'Wood Siding', 'Fiber Cement Siding', 'Vinyl Siding', 'Stone', 'Adobe']),
  roof: chipOpts(['Tile', 'Asphalt Shingle', 'Foam (Flat)', 'Metal']),
  foundation: opts(['Slab', 'Crawl space', 'Basement']),
  bedrooms: opts(['1', '2', '3', '4', '5', '6 or more']),
  bathrooms: opts(['1', '1.5', '2', '2.5', '3', '3.5', '4 or more']),
  garage: opts(['None', 'Carport', '1-car', '2-car', '3-car or more']),
  pool: opts(['None', 'In-ground', 'Above-ground', 'Spa only']),
  hoa: opts(['No', 'Yes']),
  // Review change: Yes puts the system on the Appliances list (_items.ts setSystemItem)
  solar: opts(['No', 'Yes']),
  battery: opts(['No', 'Yes']),
  generator: opts(['No', 'Yes']),
};

/**
 * Review change: the utilities on the Property tab, each a drop-down of who serves the home's area (Phoenix or Tucson,
 * from its city; anywhere else gets both lists). Options run A–Z after "None", then Other, which opens a field to type a
 * provider; what's typed is added to the list (customProviders, kept in the browser as the prototype's stand-in for the
 * shared database), so it's offered from then on.
 */
export type UtilityKey = 'electric' | 'gas' | 'water' | 'sewer' | 'internet' | 'landline' | 'security';
type Region = 'phoenix' | 'tucson';
export const UTILITIES: { key: UtilityKey; label: string; none?: string; providers: Record<Region, string[]> }[] = [
  { key: 'electric', label: 'Electricity', providers: { phoenix: ['APS', 'SRP'], tucson: ['TEP (Tucson Electric Power)', 'Trico Electric Cooperative'] } },
  {
    key: 'gas',
    label: 'Natural Gas or Heating',
    none: 'None (all electric)',
    providers: { phoenix: ['Southwest Gas', 'AmeriGas (propane)', 'Ferrellgas (propane)'], tucson: ['Southwest Gas', 'AmeriGas (propane)', 'Ferrellgas (propane)'] },
  },
  {
    key: 'water',
    label: 'Water',
    providers: {
      phoenix: ['City of Phoenix Water Services', 'EPCOR Water', 'Arizona Water Company', 'Private well'],
      tucson: ['Tucson Water', 'Metro Water District', 'Oro Valley Water Utility', 'Private well'],
    },
  },
  {
    key: 'sewer',
    label: 'Sewer',
    providers: {
      phoenix: ['City of Phoenix Water Services', 'EPCOR Water', 'Septic system'],
      tucson: ['Pima County Wastewater Reclamation', 'Septic system'],
    },
  },
  {
    key: 'internet',
    label: 'Internet and Cable TV',
    none: 'None',
    providers: {
      phoenix: ['Cox Communications', 'Quantum Fiber', 'Starlink', 'T-Mobile Home Internet', 'Verizon Home Internet', 'DIRECTV', 'DISH'],
      tucson: ['Cox Communications', 'Quantum Fiber', 'Starlink', 'T-Mobile Home Internet', 'DIRECTV', 'DISH'],
    },
  },
  { key: 'landline', label: 'Landline Phone', none: 'None', providers: { phoenix: ['Cox Voice', 'Lumen (CenturyLink)'], tucson: ['Cox Voice', 'Lumen (CenturyLink)'] } },
  {
    key: 'security',
    label: 'Security System',
    none: 'None',
    providers: {
      phoenix: ['ADT', 'Brinks Home', 'Ring Alarm', 'SimpliSafe', 'Vivint'],
      tucson: ['ADT', 'Brinks Home', 'Ring Alarm', 'SimpliSafe', 'Vivint'],
    },
  },
];

const CUSTOM_PROVIDERS_KEY = 'hc-provider-options';
const customProviders = () => loadJson<Partial<Record<UtilityKey, string[]>>>('local', CUSTOM_PROVIDERS_KEY, {});

/** Adds a typed provider to the utility's list (the prototype's stand-in for saving it to the shared database) */
export function addProvider(key: UtilityKey, name: string) {
  const all = customProviders();
  const list = all[key] ?? [];
  if (!list.some((p) => p.toLowerCase() === name.toLowerCase())) saveJson('local', CUSTOM_PROVIDERS_KEY, { ...all, [key]: [...list, name] });
}

/** A utility's drop-down for a home in `city`: "None" (if it has one), the area's providers and added ones A–Z, then Other */
export function providerOptions(key: UtilityKey, city: string) {
  const u = UTILITIES.find((x) => x.key === key)!;
  const c = city.trim().toLowerCase();
  const region: Region[] = c === 'tucson' ? ['tucson'] : c === 'phoenix' ? ['phoenix'] : ['phoenix', 'tucson'];
  const names = [...new Set([...region.flatMap((r) => u.providers[r]), ...(customProviders()[key] ?? [])])].sort((a, b) => a.localeCompare(b));
  return opts([...(u.none ? [u.none] : []), ...names, OTHER]);
}

const BLANK: PropertyInfo = {
  nickname: '', street: '', street2: '', city: '', state: 'AZ', zip: '', homeType: '', yearBuilt: '', stories: '', exterior: [], roof: [],
  exteriorOther: '', roofOther: '', foundation: '', livingArea: '', lotSize: '', bedrooms: '', bathrooms: '', garage: '', pool: '', electric: '', gas: '', water: '',
  sewer: '', internet: '', landline: '', security: '', solar: '', battery: '', generator: '', hoa: '', hoaName: '', hoaContact: '',
  hoaEmail: '', hoaPhone: '',
};

/** Marty's home (2218 W Palm Ln), as the rest of the prototype describes it: 3 bed, 2 bath, 1,850 sq ft, 1978, pool */
const PALM: Omit<PropertyInfo, 'nickname' | 'street' | 'street2' | 'city' | 'state' | 'zip'> = {
  homeType: 'Single-family', yearBuilt: '1978', stories: '1', exterior: ['Stucco'], roof: ['Tile'], exteriorOther: '',
  roofOther: '', foundation: 'Slab',
  livingArea: '1,850', lotSize: '7,200 sq ft', bedrooms: '3', bathrooms: '2', garage: '2-car', pool: 'In-ground',
  electric: 'APS', gas: 'Southwest Gas', water: 'City of Phoenix Water Services', sewer: 'City of Phoenix Water Services',
  internet: 'Cox Communications', landline: 'None', security: 'Ring Alarm', solar: 'No', battery: 'No', generator: 'No',
  hoa: 'No', hoaName: '', hoaContact: '',
  hoaEmail: '', hoaPhone: '',
};

const propertyKey = (fresh: boolean, homeId: string) => (fresh ? 'hc-new-owner-property' : `hc-owner-property-${homeId}`);

/**
 * A home's property details: the ones saved on the Home page, else what's known: Marty's home has its sample details;
 * the new homeowner's starts from what they typed on Your home (C04: home type, size, year built, pool); any other
 * home has just its address.
 */
export function loadProperty(
  fresh: boolean,
  home: { id: string; address: string; address2?: string; city: string; zip: string },
  signup: SavedHome | null,
): PropertyInfo {
  const address = { street: home.address, street2: home.address2 ?? '', city: home.city, state: 'AZ', zip: home.zip };
  let known: PropertyInfo = { ...BLANK, ...address };
  if (fresh && signup) {
    const d = signup.details;
    known = {
      ...known,
      homeType: d.type ?? '',
      yearBuilt: d.year ?? '',
      livingArea: (d.size ?? '').replace(/\s*sq ft$/i, ''),
      pool: d.pool === 'Yes' ? 'In-ground' : d.pool === 'No' ? 'None' : '',
    };
  } else if (!fresh && home.id === 'palm') {
    known = { ...known, ...PALM };
  }
  const stored = loadJson<Partial<Record<keyof PropertyInfo, string | string[]>>>('session', propertyKey(fresh, home.id), {});
  // Saved before the two fields became multi-select, they were one choice (a string): read that as a list of one
  const list = (v: string | string[] | undefined, fallback: string[]) => (v === undefined ? fallback : Array.isArray(v) ? v : v ? [v] : []);
  return {
    ...known,
    ...(stored as Partial<PropertyInfo>),
    exterior: list(stored.exterior, known.exterior),
    roof: list(stored.roof, known.roof),
    nickname: getNickname(fresh, home.id),
  };
}

/** The Property tab's single-choice drop-downs (Outside Construction and Roof Type are chips, see C95) */
export type SingleChoiceKey = Exclude<keyof typeof PROPERTY_OPTIONS, 'exterior' | 'roof'>;

/** Saves the details; the nickname is kept in prototype/homeNickname.ts, where the page headers read it */
export function saveProperty(fresh: boolean, homeId: string, { nickname, ...info }: PropertyInfo) {
  saveJson('session', propertyKey(fresh, homeId), info);
  setNickname(fresh, homeId, nickname);
}

/** How much the agent does on its own with upkeep */
export type UpkeepMode = 'remind' | 'suggest' | 'book';

export type AgentSettings = {
  upkeep: UpkeepMode;
  /** Quotes to gather before a repair or improvement */
  quotes: string;
  suggestImprovements: boolean;
  rebates: boolean;
  endOfLife: boolean;
  seasonal: boolean;
  permits: boolean;
  licensedOnly: boolean;
  preferPast: boolean;
  askBeforeEntry: boolean;
};

export const DEFAULT_AGENT_SETTINGS: AgentSettings = {
  upkeep: 'suggest',
  quotes: '3',
  suggestImprovements: true,
  rebates: true,
  endOfLife: true,
  seasonal: true,
  permits: false,
  licensedOnly: true,
  preferPast: true,
  askBeforeEntry: true,
};

const settingsKey = (fresh: boolean, homeId: string) => (fresh ? 'hc-new-owner-agent-settings' : `hc-owner-agent-settings-${homeId}`);

export const loadAgentSettings = (fresh: boolean, homeId: string): AgentSettings => ({
  ...DEFAULT_AGENT_SETTINGS,
  ...loadJson<Partial<AgentSettings>>('session', settingsKey(fresh, homeId), {}),
});

export const saveAgentSettings = (fresh: boolean, homeId: string, s: AgentSettings) => saveJson('session', settingsKey(fresh, homeId), s);

/** Review change: each Property field's name, as the Undo bar says it ("Undo Roof Type") */
export const FIELD_LABELS: Record<keyof PropertyInfo, string> = {
  nickname: 'Property Nickname', street: 'Street Address', street2: 'Street Address 2', city: 'City', state: 'State', zip: 'ZIP',
  homeType: 'Home Type', yearBuilt: 'Year Built', stories: 'Stories', exterior: 'Outside Construction', roof: 'Roof Type',
  exteriorOther: 'Other Outside Construction', roofOther: 'Other Roof Type', foundation: 'Foundation', livingArea: 'Living Area',
  lotSize: 'Lot Size', bedrooms: 'Bedrooms', bathrooms: 'Bathrooms', garage: 'Garage', pool: 'Pool', electric: 'Electricity',
  gas: 'Natural Gas or Heating', water: 'Water', internet: 'Internet and Cable TV', landline: 'Landline Phone', security: 'Security System',
  solar: 'Solar System', battery: 'Battery Backup', generator: 'Generator',
  sewer: 'Sewer', hoa: 'HOA', hoaName: 'HOA Community Name', hoaContact: 'HOA Contact Person', hoaEmail: 'HOA Contact Email',
  hoaPhone: 'HOA Contact Phone',
};

/**
 * Review change: the Property tab saves every change as it's made, and keeps a list of them for Undo: what changed and
 * the details from before. Undo steps back one save at a time, as far as the start of the session. Kept in the browser
 * session per home (reloads and tab switches keep it); any sign-in or sign-out clears it (newUser.ts clearNewUser).
 */
/** One step of the Undo list; `types` (review change): the property's kinds before a Property Type change */
export type PropertyChange = { label: string; before: PropertyInfo; types?: string[] };
export const PROPERTY_UNDO_PREFIX = 'hc-owner-property-undo-';
const undoKey = (fresh: boolean, homeId: string) => (fresh ? 'hc-new-owner-property-undo' : `${PROPERTY_UNDO_PREFIX}${homeId}`);
export const loadPropertyHistory = (fresh: boolean, homeId: string) => loadJson<PropertyChange[]>('session', undoKey(fresh, homeId), []);
export const savePropertyHistory = (fresh: boolean, homeId: string, list: PropertyChange[]) =>
  saveJson('session', undoKey(fresh, homeId), list.length ? list.slice(-50) : null);
