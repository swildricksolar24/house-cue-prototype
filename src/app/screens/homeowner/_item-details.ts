import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { homeDevices } from '../../data/sample';

/**
 * Review change: invented details for every item on Systems and appliances (data/sample.ts homeItems), shown on the item
 * page (C23) in the History, Warranty, Documents and Live data tabs. Warranties and claims (C25) lists every warranty,
 * the Document vault (C24) every document, and the devices are in data/sample.ts homeDevices (Connected devices, C46).
 * Companies are invented.
 */
export type ItemRow = { title: string; meta: string; tag: string; tone: TaskRowTagTone };
/**
 * Review change: a history entry in parts, for the History table (C23, like My jobs): what was done, when (with a short
 * note), who did it (the pro, or You), what it cost and the type
 */
export type HistoryKind = 'Project' | 'Task' | 'Check-up';
export type ItemHistory = { title: string; date: string; note?: string; by: string; cost?: string; kind: HistoryKind };
type ItemDevice = { name: string; room: string; platform: string; reading: string };
/**
 * Review change: each smart-home account's state as Connected devices (C46) starts it: Google Home connected (readings
 * live), Apple Home needs signing in again (its devices paused), Alexa / Ring not connected (no readings)
 */
type AccountState = 'Live' | 'Paused' | 'Not connected';
export const accountState: Record<string, AccountState> = { 'Google Home / Nest': 'Live', 'Apple Home': 'Paused', 'Alexa / Ring': 'Not connected' };
/**
 * Review change: brand (and the model without it, when the item's model text isn't "<brand> <model>"), when it was
 * made and when it was installed (Month YYYY), for the item's Overview (C23)
 */
type ItemDetails = { brand: string; model?: string; manufactured: string; installed: string; serial: string; history: ItemHistory[]; warranty: ItemRow; documents: ItemRow[]; devices: ItemDevice[] };

const device = (id: string): ItemDevice => {
  const d = homeDevices.find((x) => x.id === id)!;
  return { name: d.name, room: d.room, platform: d.platform, reading: d.reading };
};
const active = (title: string, meta: string): ItemRow => ({ title, meta, tag: 'Active', tone: 'success' });
const expired = (title: string, meta: string): ItemRow => ({ title, meta, tag: 'Expired', tone: 'info' });
const manual = (title: string, meta: string): ItemRow => ({ title, meta, tag: 'Manual', tone: 'info' });
const receipt = (title: string, meta: string): ItemRow => ({ title, meta, tag: 'Receipt', tone: 'success' });
const invoice = (title: string, meta: string): ItemRow => ({ title, meta, tag: 'Invoice', tone: 'info' });
/**
 * An entry from one line, "<date> · <pro, for a job> · <note> · <$cost> · <Job | Task | Check-up>"; a task or check-up
 * was done by you ("(DIY)" in the title is dropped, the Done by column says it)
 */
const h = (title: string, line: string): ItemHistory => {
  const parts = line.split(' · ');
  const kind = parts.pop() as HistoryKind;
  const date = parts.shift()!;
  const cost = parts.find((p) => p.startsWith('$'));
  const rest = parts.filter((p) => p !== cost);
  const by = kind === 'Project' ? rest.shift() ?? 'A pro' : 'You';
  return { title: title.replace(/ \(DIY\)$/, ''), date, note: rest.join(' · ') || undefined, by, cost, kind };
};

export const itemDetails: Record<string, ItemDetails> = {
  ac: {
    brand: 'Trane',
    manufactured: 'Jan 2011',
    installed: 'Apr 2011',
    serial: 'XR14-1187-2291',
    history: [
      h('AC tune-up', 'Mar 12, 2025 · Zephyrline HVAC · $149 · Project'),
      h('Filter replaced (DIY)', 'Jan 8, 2025 · photo added · Task'),
      h('Photo check-up: all good', 'Nov 2, 2024 · Check-up'),
      h('Refrigerant top-up', 'Jul 20, 2023 · Zephyrline HVAC · $260 · Project'),
    ],
    warranty: expired('Trane', 'Manufacturer · ended Mar 2021'),
    documents: [
      manual('Trane XR14 owner’s manual', 'From email · Mar 2023'),
      invoice('AC tune-up invoice', 'Zephyrline HVAC · $149 · Mar 12, 2025'),
    ],
    devices: [device('thermostat')],
  },
  'water-heater': {
    brand: 'Rheem',
    model: 'Performance 50',
    manufactured: 'Mar 2019',
    installed: 'Jun 2019',
    serial: 'RH50-0419-8813',
    history: [
      h('Tank flushed', 'Dec 2, 2024 · Ironwood Plumbing · $135 · Project'),
      h('Pressure relief valve tested (DIY)', 'Dec 2, 2024 · works · Task'),
      h('Photo check-up: no leaks', 'Jun 10, 2024 · Check-up'),
    ],
    warranty: active('Rheem', 'Manufacturer · ends Jun 2026'),
    documents: [
      receipt('Water heater receipt', '$1,240 · Jun 4, 2020'),
      { title: 'Rheem water heater warranty', meta: 'Ends Jun 2026', tag: 'Warranty', tone: 'success' },
      manual('Rheem Performance 50 manual', 'From email · Jun 2020'),
    ],
    devices: [device('wh-leak')],
  },
  dryer: {
    brand: 'Maytag',
    manufactured: 'Jan 2018',
    installed: 'Mar 2018',
    serial: 'MD62-2310-4407',
    history: [
      h('Lint screen replaced (DIY)', 'Mar 3, 2025 · $18 · Task'),
      h('Vent cleaned', 'Oct 14, 2024 · Cactus Duct Pros · $95 · Project'),
      h('Photo check-up: vent hose crushed', 'Sep 30, 2024 · Check-up'),
    ],
    warranty: expired('Maytag', 'Manufacturer · ended Mar 2019'),
    documents: [manual('Maytag MED6230 owner’s manual', 'From email · Mar 2018'), receipt('Dryer receipt', '$849 · Mar 2, 2018')],
    devices: [device('dryer-vibration')],
  },
  'garbage-disposal': {
    brand: 'InSinkErator',
    model: 'Evolution',
    manufactured: 'Apr 2017',
    installed: 'Jun 2017',
    serial: 'ISE-7745-1172',
    history: [
      h('Pro visit: grinding noise', 'Today · Desert Bloom Plumbing · on site · Project'),
      h('Cleaned with ice and baking soda (DIY)', 'Sep 20, 2026 · Task'),
      h('Jam cleared (DIY)', 'Aug 19, 2025 · hex key · Task'),
      h('Splash guard replaced (DIY)', 'Feb 2, 2024 · $12 · Task'),
    ],
    warranty: expired('InSinkErator', 'In-home service · ended Jun 2024'),
    documents: [manual('InSinkErator Evolution manual', 'From email · Jun 2017'), receipt('Garbage disposal receipt', '$329 · Jun 12, 2017')],
    devices: [device('kitchen-sink-leak')],
  },
  'pool-pump': {
    brand: 'Pentair',
    model: 'SuperFlo',
    manufactured: 'Feb 2022',
    installed: 'May 2022',
    serial: 'PSF-0962-3390',
    history: [
      h('Basket cleaned (DIY)', 'Oct 30, 2025 · Task'),
      h('Pump motor repaired', 'Feb 18, 2025 · Fernhollow Pool Care · $310 · Project'),
      h('Photo check-up: seal leaking', 'Feb 3, 2025 · Check-up'),
    ],
    warranty: active('Fernhollow Pool Care', 'Workmanship · ends Feb 2027'),
    documents: [
      invoice('Pool pump repair invoice', 'Fernhollow Pool Care · $310 · Feb 18, 2025'),
      manual('Pentair SuperFlo manual', 'From email · May 2022'),
    ],
    devices: [device('pool-plug')],
  },
  roof: {
    brand: 'Desert Crest Tile',
    model: 'Concrete tile',
    manufactured: 'Aug 2009',
    installed: 'Oct 2009',
    serial: 'Not applicable',
    history: [
      h('Cracked tiles replaced', 'Jul 2, 2025 · Summit Tile & Roof · $240 · Project'),
      h('Roof line photo check-up: 2 cracked tiles', 'Jun 12, 2025 · Check-up'),
      h('Underlayment inspected', 'Mar 2023 · home inspection · Check-up'),
    ],
    warranty: active('Summit Tile & Roof', 'Workmanship · ends Jul 2027'),
    documents: [
      invoice('Tile repair invoice', 'Summit Tile & Roof · $240 · Jul 2, 2025'),
      { title: 'Home inspection report', meta: 'Mar 2023 · 42 pages', tag: 'Inspection', tone: 'warning' },
    ],
    devices: [device('attic-temp')],
  },
  'smoke-alarms': {
    brand: 'First Alert',
    model: 'SCO5CN × 4',
    manufactured: 'Nov 2021',
    installed: 'Feb 2022',
    serial: 'FA-3108-6620 (4 alarms)',
    history: [
      h('Monthly test: all 4 working (DIY)', 'Nov 1, 2025 · Task'),
      h('Batteries replaced (DIY)', 'Mar 9, 2025 · $24 · Task'),
      h('4 alarms installed', 'Feb 9, 2022 · Bright Spark Electric · $280 · Project'),
    ],
    warranty: active('First Alert', 'Manufacturer · ends Feb 2032'),
    documents: [manual('First Alert smoke and CO alarm manual', 'From email · Feb 2022'), invoice('Alarm install invoice', 'Bright Spark Electric · $280 · Feb 9, 2022')],
    devices: [device('smoke'), device('bedroom-smoke')],
  },
  dishwasher: {
    brand: 'Bosch',
    model: '300 Series',
    manufactured: 'Jan 2021',
    installed: 'Apr 2021',
    serial: 'SHX-5521-5528',
    history: [
      h('Filter cleaned (DIY)', 'Sep 22, 2025 · Task'),
      h('Door gasket replaced', 'May 5, 2024 · Pinnacle Appliance Repair · $85 · Project'),
      h('Photo check-up: all good', 'Jan 15, 2024 · Check-up'),
    ],
    warranty: expired('Bosch', 'Manufacturer · ended Apr 2022'),
    documents: [manual('Bosch 300 Series manual', 'From email · Apr 2021'), receipt('Dishwasher receipt', '$749 · Apr 10, 2021')],
    devices: [device('dishwasher-leak')],
  },
  refrigerator: {
    brand: 'LG',
    manufactured: 'May 2020',
    installed: 'Jul 2020',
    serial: 'LRM-8834-6041',
    history: [
      h('Water filter replaced (DIY)', 'Aug 3, 2025 · $45 · Task'),
      h('Ice maker repaired', 'Jan 14, 2024 · Pinnacle Appliance Repair · $165 · Project'),
      h('Coils vacuumed (DIY)', 'Oct 6, 2023 · Task'),
    ],
    warranty: active('LG', 'Compressor · ends Jul 2030'),
    documents: [manual('LG refrigerator manual', 'From email · Jul 2020'), receipt('Refrigerator receipt', '$2,199 · Jul 18, 2020')],
    devices: [device('fridge')],
  },
  washer: {
    brand: 'Maytag',
    manufactured: 'Jan 2018',
    installed: 'Mar 2018',
    serial: 'MHW-4076-2287',
    history: [
      h('Drain filter cleaned (DIY)', 'Jul 12, 2025 · Task'),
      h('Hoses replaced with braided steel (DIY)', 'Mar 8, 2023 · $60 · Task'),
      h('Photo check-up: all good', 'Feb 20, 2023 · Check-up'),
    ],
    warranty: active('Maytag', 'Motor and basket · ends Mar 2028'),
    documents: [manual('Maytag MHW6630 owner’s manual', 'From email · Mar 2018'), receipt('Washer receipt', '$799 · Mar 2, 2018')],
    devices: [device('washer-leak')],
  },
  'garage-door': {
    brand: 'LiftMaster',
    manufactured: 'Jun 2016',
    installed: 'Aug 2016',
    serial: 'LM-1293-0915',
    history: [
      h('Springs and rollers tuned', 'Apr 22, 2025 · Ocotillo Garage Doors · $129 · Project'),
      h('Remote battery replaced (DIY)', 'Dec 7, 2024 · Task'),
      h('Photo check-up: all good', 'Aug 1, 2024 · Check-up'),
    ],
    warranty: active('Chamberlain', 'Manufacturer · ends Aug 2026'),
    documents: [manual('LiftMaster 87504 manual', 'From email · Aug 2016'), receipt('Garage door opener receipt', '$629 · Aug 20, 2016')],
    devices: [device('garage-door')],
  },
  'water-softener': {
    brand: 'Culligan',
    manufactured: 'Apr 2020',
    installed: 'Jun 2020',
    serial: 'CHE-6650-7734',
    history: [
      h('Salt added (DIY)', 'Nov 10, 2025 · 2 bags · Task'),
      h('Resin bed serviced', 'Sep 5, 2024 · Clearwater Soft Water · $110 · Project'),
      h('Hardness test: 1 gpg', 'Sep 5, 2024 · Check-up'),
    ],
    warranty: active('Culligan', 'Tanks · ends Jun 2030'),
    documents: [manual('Culligan HE 1.5 manual', 'From email · Jun 2020'), receipt('Water softener receipt', '$1,850 · Jun 1, 2020')],
    devices: [device('softener-salt')],
  },
  'ceiling-fans': {
    brand: 'Hunter',
    model: 'Arcadia × 3',
    manufactured: 'Mar 2015',
    installed: 'May 2015',
    serial: 'HN-2047-5120 (living room)',
    history: [
      h('Blades cleaned and balanced (DIY)', 'Apr 6, 2025 · Task'),
      h('Photo check-up: wobble fixed', 'Sep 12, 2023 · Check-up'),
      h('Bedroom fan motor replaced', 'Aug 30, 2023 · Bright Spark Electric · $210 · Project'),
    ],
    warranty: active('Hunter', 'Motor · lifetime'),
    documents: [manual('Hunter ceiling fan manual', 'From email · May 2015'), invoice('Fan motor invoice', 'Bright Spark Electric · $210 · Aug 30, 2023')],
    devices: [device('fan-switch')],
  },
  irrigation: {
    brand: 'Hunter',
    manufactured: 'Feb 2019',
    installed: 'Apr 2019',
    serial: 'PC-9381-4458',
    history: [
      h('Broken drip line fixed', 'Jun 28, 2025 · Greenline Irrigation · $140 · Project'),
      h('Photo check-up: 1 clogged emitter', 'Jun 20, 2025 · Check-up'),
      h('Spring schedule set (DIY)', 'Mar 15, 2025 · Task'),
    ],
    warranty: expired('Hunter', 'Manufacturer · ended Apr 2021'),
    documents: [manual('Hunter Pro-C manual', 'From email · Apr 2019'), invoice('Drip line repair invoice', 'Greenline Irrigation · $140 · Jun 28, 2025')],
    devices: [device('rain-sensor')],
  },
};
