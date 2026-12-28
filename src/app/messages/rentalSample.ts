import { portfolioProperties } from '../data/sample';
import { getCompanyName } from '../prototype/portfolio';
import type { LinkTarget } from '../screens/homeowner/_linked-docs';
import type { Chat, Conversation, Member, Message, Party } from './store';

/**
 * The landlord's and the tenants' sample messages (store.ts adds them to the rest). One chat per tenant, with a
 * conversation per project on their unit (screens/homeowner/_jobs.ts, by its id) or topic; the landlord's chats with the
 * pros on those projects; and the tenants' own chats with a pro who is coming to their home, which the landlord allows
 * or turns off in the property's rules. Invented people, companies and messages.
 */

/** The landlord the prototype signs in as (Biff Tannen's business), and the new landlord, who starts with no chats */
export const LANDLORD = 'landlord';
export const NEW_LANDLORD = 'new-landlord';
export const isLandlordId = (id: string) => id === LANDLORD || id === NEW_LANDLORD;

/** "1418 E Roosevelt St, Unit A", or the address alone for a one-unit home */
export const unitPlace = (short: string, unit?: string) => (unit && unit !== '—' ? `${short}, Unit ${unit}` : short);
/** A project's place on the landlord's list ("1418 E Roosevelt · A") as a chat shows it */
export function jobPlaceLabel(property: string): string {
  const [street, unit] = property.split(' · ');
  return unitPlace(portfolioProperties.find((p) => p.short.startsWith(street))?.short ?? street, unit);
}

/** Named by their business, which the landlord can rename (Settings) */
const landlordParty = (): Party => ({
  get name() {
    return getCompanyName();
  },
  role: 'landlord',
  sub: 'Landlord',
});

export const RENTAL_PARTIES: Record<string, Party> = {
  [LANDLORD]: landlordParty(),
  [NEW_LANDLORD]: landlordParty(),
  ...Object.fromEntries(
    portfolioProperties.flatMap((p) =>
      p.tenants.filter((t) => t.name !== 'No tenant').map((t) => [t.id, { name: t.name, role: 'tenant', sub: `Tenant · ${unitPlace(p.short, t.unit)}` } satisfies Party]),
    ),
  ),
  sonoran: { name: 'Sonoran Plumbing Co.', role: 'pro', sub: 'Plumbing · Phoenix and Tucson' },
  'saguaro-appliance': { name: 'Saguaro Appliance Repair', role: 'pro', sub: 'Appliances · Phoenix' },
  'desert-roof': { name: 'Desert Roof Co.', role: 'pro', sub: 'Roofing · Tucson' },
  'valley-fixit': { name: 'Valley Fix-It', role: 'pro', sub: 'Handyman · Phoenix' },
  'desert-air': { name: 'Desert Air Co.', role: 'pro', sub: 'Heating and cooling · Tucson' },
};

type Tools = {
  at: (day: string, time?: string) => number;
  msg: (chatId: string, convoId: string, from: string, text: string, when: number, extra?: Partial<Message>) => Message;
  members: (...ids: string[]) => Member[];
};

export function rentalSample({ at, msg, members }: Tools): { chats: Chat[]; convos: Conversation[]; messages: Message[] } {
  const chats: Chat[] = [];
  const convos: Conversation[] = [];
  const messages: Message[] = [];
  const TODAY = '2026-11-18';
  const YDAY = '2026-11-17';
  const project = (id: string, label: string): LinkTarget => ({ kind: 'job', id, label });

  type Line = [from: string, text: string, day: string, time: string, photo?: string];
  const chat = (id: string, kind: Chat['kind'], people: string[], current: string) => chats.push({ id, kind, members: members(...people), current });
  const convo = (chatId: string, id: string, title: string, property: string, lines: Line[], more: Partial<Conversation> & { job?: string } = {}) => {
    const { job, ...rest } = more;
    convos.push({ id, chatId, title, property, links: { shared: job ? [project(job, title)] : [], customer: [], pro: [] }, status: 'open', ...rest });
    for (const [from, text, day, time, photo] of lines) messages.push(msg(chatId, id, from, text, at(day, time), photo ? { photo } : {}));
  };

  /* ---- the landlord and each tenant ---- */
  const A = '1418 E Roosevelt St, Unit A';
  chat('rental-clara', 'rental', [LANDLORD, 'clara'], 'clara-sink');
  convo('rental-clara', 'clara-sink', 'Kitchen sink leaking', A, [
    [LANDLORD, 'Hi Clara, thanks for reporting the leak. Could you send a closer photo of the pipe under the sink (the P-trap)? It helps me get the right plumber.', TODAY, '9:12'],
    ['clara', 'Sure, here it is. It drips about once a minute, more when the dishwasher runs. There’s a towel under it for now.', TODAY, '9:40', 'under-sink.jpg'],
  ], { job: 'sink' });
  convo('rental-clara', 'clara-shower', 'Shower drain slow', A, [
    [LANDLORD, 'Could you send a photo of the shower drain, and tell me how far the water rises?', TODAY, '8:05'],
  ], { job: 'shower-drain' });
  convo('rental-clara', 'clara-outlet', 'Hallway outlet loose', A, [
    [LANDLORD, 'Can you send a photo of the hallway outlet and its cover plate? Please don’t use it until someone has looked at it.', YDAY, '15:20'],
  ], { job: 'ra-outlet' });
  convo('rental-clara', 'clara-away', 'Away in December', A, [
    ['clara', 'I’m away Dec 23–27. If a visit has to happen then, the lockbox code still works.', '2026-11-14', '18:10'],
    [LANDLORD, 'Thanks for telling me. I’ll keep visits outside those days unless it’s urgent.', '2026-11-14', '19:02'],
  ]);
  convo('rental-clara', 'clara-repaint', 'Repaint living room', A, [
    ['clara', 'Could the living room be repainted? The wall by the window is scuffed.', '2026-09-10', '12:30'],
    [LANDLORD, 'I can’t do it now since it’s cosmetic, but it’s on the list for the next turnover.', '2026-09-12', '9:15'],
  ], { job: 'ra-repaint', status: 'closed', closedOn: '2026-09-12' });

  const B = '1418 E Roosevelt St, Unit B';
  chat('rental-sam', 'rental', [LANDLORD, 'sam'], 'sam-fan');
  convo('rental-sam', 'sam-fan', 'Ceiling fan buzzing', B, [
    [LANDLORD, 'Hi Sam, does the buzzing happen with the light off too, or only when the fan runs?', YDAY, '16:10'],
  ], { job: 'fan' });
  convo('rental-sam', 'sam-moveout', 'Moving out Nov 30', B, [
    [LANDLORD, 'Could we do the walkthrough the morning you move out?', '2026-11-12', '10:00'],
    ['sam', 'Yes, any time before noon works. I’ll leave both keys on the counter.', '2026-11-12', '12:44'],
  ]);

  const NINTH = '2207 N 9th Ave';
  chat('rental-goldie', 'rental', [LANDLORD, 'goldie'], 'goldie-outlet');
  convo('rental-goldie', 'goldie-outlet', 'Outlet sparks when used', NINTH, [
    [LANDLORD, 'Hi Goldie, please don’t use that outlet until it’s fixed. Which room is it in, and has the breaker tripped?', YDAY, '18:05'],
    ['goldie', 'It’s the one in the kitchen by the fridge. The breaker hasn’t tripped. We unplugged the toaster as soon as it sparked.', YDAY, '18:21'],
    [LANDLORD, 'Good call. Is the cover plate warm, or is there any burn mark around it?', YDAY, '18:24'],
    ['goldie', 'A little brown mark on the top-left corner of the plate. It’s not warm now. Photo attached.', YDAY, '18:40', 'outlet-plate.jpg'],
    [LANDLORD, 'Thanks, that helps. Can you switch off the kitchen breaker until the electrician comes? It should be labelled “Kitchen counters”.', YDAY, '18:45'],
    ['goldie', 'Done. The fridge is on a different circuit, so it’s still running.', YDAY, '19:02'],
    [LANDLORD, 'Perfect. I’m getting a quote from an electrician tonight. Are you home tomorrow morning?', YDAY, '19:05'],
    ['goldie', 'I leave at 8:30 but my partner is home all day.', YDAY, '19:18'],
    [LANDLORD, 'Great. What’s the best number for them, in case the electrician calls ahead?', YDAY, '19:20'],
    ['goldie', 'Same as mine is fine, I’ll pass it along. Should we stay off the other kitchen outlets too?', YDAY, '19:31'],
    [LANDLORD, 'Yes, please. They’re on the same breaker anyway. Thanks for being careful, Goldie.', YDAY, '19:34'],
    ['goldie', 'No problem. One more thing: it smelled a bit like burnt plastic this morning, but it’s gone now.', TODAY, '7:48'],
  ], { job: 'outlet' });
  convo('rental-goldie', 'goldie-garage', 'Garage door spring', NINTH, [
    ['goldie', 'The garage door still sticks halfway after the repair.', '2026-11-06', '17:25'],
    [LANDLORD, 'Thanks for checking. I’ve told the pro and I’m holding the payment until it’s right.', '2026-11-06', '18:10'],
  ], { job: 'garage' });

  const PIMA = '5602 E Pima St, Unit ';
  chat('rental-lou', 'rental', [LANDLORD, 'lou'], 'lou-faucet');
  convo('rental-lou', 'lou-faucet', 'Bathroom faucet drip', `${PIMA}1`, [
    [LANDLORD, 'The plumber says the faucet is done. Any more drips?', YDAY, '15:00'],
    ['lou', 'Fixed, no drip since. Thanks!', YDAY, '17:32'],
  ], { job: 'faucet' });
  chat('rental-gerald', 'rental', [LANDLORD, 'gerald'], 'gerald-roof');
  convo('rental-gerald', 'gerald-roof', 'Roof leak over bedroom', `${PIMA}2`, [
    ['gerald', 'The stain over the bed got a little bigger after Saturday’s rain. I moved the bed and put a bucket under it.', '2026-11-16', '8:20'],
    [LANDLORD, 'Thank you. Three roofers are quoting now, and I’ll pick one this week.', '2026-11-16', '9:05'],
  ], { job: 'roof' });
  chat('rental-douglas', 'rental', [LANDLORD, 'douglas'], 'douglas-repaint');
  convo('rental-douglas', 'douglas-repaint', 'Repaint bedroom', `${PIMA}3`, [
    [LANDLORD, 'I looked at the lease, and repainting for a new color isn’t something I cover. You’re welcome to paint it yourself if it goes back to white when you leave.', '2026-11-10', '11:00'],
    ['douglas', 'Understood, thanks for looking.', '2026-11-10', '12:15'],
  ], { job: 'repaint', status: 'closed', closedOn: '2026-11-10' });

  const FOURTH = '812 S 4th Ave';
  chat('rental-marvin', 'rental', [LANDLORD, 'marvin'], 'marvin-remote');
  convo('rental-marvin', 'marvin-remote', 'Garage door remote not working', FOURTH, [
    ['marvin', 'The garage remote stopped working. New batteries didn’t help, but the wall button still opens the door.', TODAY, '8:30', 'garage-remote.jpg'],
    [LANDLORD, 'Thanks, that points to the opener. I’m looking at it today.', TODAY, '9:05'],
  ], { job: '4th-garage-remote' });
  convo('rental-marvin', 'marvin-smoke', 'Replace the bedroom smoke detector', FOURTH, [
    [LANDLORD, 'Camelback Electric couldn’t get in for the 2–4 visit yesterday. Could someone be home Monday, 9–11 AM?', TODAY, '7:55'],
  ], { job: '4th-smoke-detector' });
  convo('rental-marvin', 'marvin-cooler', 'Swamp cooler winterized', FOURTH, [
    [LANDLORD, 'The cooler is drained and covered for the winter. No need to touch it until spring.', '2026-10-30', '14:20'],
    ['marvin', 'Great, thanks.', '2026-10-30', '15:01'],
  ], { job: '4th-cooler', status: 'closed', closedOn: '2026-10-30' });

  /* ---- the landlord and the pros on their projects ---- */
  chat('ll-bluequail', 'pro', [LANDLORD, 'bluequail'], 'll-ac');
  convo('ll-bluequail', 'll-ac', 'AC not cooling', A, [
    ['bluequail', 'Booked for Thu, Nov 20, 8–10 AM. We’ll text the tenant when we’re on the way.', '2026-11-16', '10:15'],
    [LANDLORD, 'Good. If it’s more than the diagnostic, send me the price before you start.', '2026-11-16', '10:40'],
  ], { job: 'ac', status: 'hired', price: 189 });
  chat('ll-sonoran', 'pro', [LANDLORD, 'sonoran'], 'll-pilot');
  convo('ll-sonoran', 'll-pilot', 'Water heater pilot out', FOURTH, [
    ['sonoran', 'No one was home for the 10–12 visit today, and there’s no lockbox on file. Next opening is Fri, 1–3 PM.', TODAY, '12:10'],
  ], { job: 'water-heater', status: 'hired' });
  convo('ll-sonoran', 'll-faucet', 'Bathroom faucet drip', `${PIMA}1`, [
    ['sonoran', 'Done. Replaced the cartridge and seals, and photos are on the project.', YDAY, '14:35'],
  ], { job: 'faucet', status: 'hired', price: 165 });
  chat('ll-saguaro-appliance', 'pro', [LANDLORD, 'saguaro-appliance'], 'll-disposal');
  convo('ll-saguaro-appliance', 'll-disposal', 'Garbage disposal jammed', NINTH, [
    ['saguaro-appliance', 'On site and started at 9:50 AM. It looks like a jam, no parts needed so far.', TODAY, '9:52'],
  ], { job: 'disposal', status: 'hired', price: 140 });
  chat('ll-desert-roof', 'pro', [LANDLORD, 'desert-roof'], 'll-roof');
  convo('ll-desert-roof', 'll-roof', 'Roof leak over bedroom', `${PIMA}2`, [
    ['desert-roof', 'Our quote is $420 to reseal the vent and replace six shingles. We can come Fri, 9–11 AM.', TODAY, '8:40'],
  ], { job: 'roof', status: 'quoted', price: 420 });
  chat('ll-valley-fixit', 'pro', [LANDLORD, 'valley-fixit'], 'll-garage');
  convo('ll-valley-fixit', 'll-garage', 'Garage door spring', NINTH, [
    [LANDLORD, 'The door still sticks halfway. The payment is on hold until it’s fixed.', '2026-11-06', '18:15'],
    ['valley-fixit', 'We think the track is bent, which wasn’t part of the job. Can we send photos?', '2026-11-07', '9:30'],
  ], { job: 'garage', status: 'hired', price: 310 });

  /* ---- tenants and the pros coming to their home (when the landlord allows it): visits only, never prices ---- */
  chat('clara-bluequail', 'pro', ['clara', 'bluequail'], 'clara-ac');
  convo('clara-bluequail', 'clara-ac', 'AC not cooling', A, [
    ['bluequail', 'Hi Clara, we’re coming Thu, Nov 20, 8–10 AM for the AC. Is there a gate code, or a pet we should know about?', '2026-11-16', '10:20'],
    ['clara', 'No code. There’s one cat, and she’ll be in the bedroom with the door shut.', '2026-11-16', '12:02'],
  ], { job: 'ac' });
  chat('clara-copperwick', 'pro', ['clara', 'copperwick'], 'clara-bathfan');
  convo('clara-copperwick', 'clara-bathfan', 'Bathroom fan noisy', A, [
    ['copperwick', 'The new fan motor is in. Let me know if you still hear anything.', '2026-10-27', '15:30'],
    ['clara', 'Quiet now, thank you.', '2026-10-28', '8:12'],
  ], { job: 'bath-fan', status: 'closed', closedOn: '2026-10-28' });
  chat('marvin-desert-air', 'pro', ['marvin', 'desert-air'], 'marvin-hvac');
  convo('marvin-desert-air', 'marvin-hvac', 'Annual HVAC tune-up', FOURTH, [
    ['desert-air', 'Hi Marvin, your tune-up is Mon, Dec 8, 8–10 AM. It takes about an hour, and we need to reach the thermostat and the attic hatch.', YDAY, '11:00'],
  ], { job: '4th-hvac-tuneup' });
  chat('marvin-sonoran', 'pro', ['marvin', 'sonoran'], 'marvin-pilot');
  convo('marvin-sonoran', 'marvin-pilot', 'Water heater pilot out', FOURTH, [
    ['sonoran', 'We knocked at 10:20 for the water heater but no one was home. When can we come back?', TODAY, '10:25'],
  ], { job: 'water-heater' });

  /* ---- a homeowner who rents out a home of their own (Marty's 4410 Pine Ridge Rd, prototype/rentals.ts) ---- */
  chat('rental-jennifer', 'rental', ['marty', 'jennifer'], 'jennifer-furnace');
  convo('rental-jennifer', 'jennifer-furnace', 'Furnace making a rattling noise', 'pine-ridge', [
    ['jennifer', 'The furnace rattles for a minute or so every time it starts. It still heats fine.', '2026-12-14', '8:10'],
    ['marty', 'Thanks for telling me. I have a quote, and I’ll decide on it soon.', '2026-12-14', '9:25'],
  ], { job: 'rental-furnace' });
  convo('rental-jennifer', 'jennifer-faucet', 'Kitchen faucet drips', 'pine-ridge', [
    ['jennifer', 'The kitchen faucet drips when it’s off.', '2026-12-03', '19:00'],
    ['marty', 'Got it. A plumber is approved, and they’ll send you a time.', '2026-12-03', '19:20'],
  ], { job: 'rental-faucet' });

  return { chats, convos, messages };
}

/* ---------------- Canned answers ---------------- */

/** A tenant's first answer about a project, then the general ones in turn */
export const TENANT_ANSWERS: Record<string, { text: string; photo?: string }> = {
  sink: { text: 'Tomorrow morning works. I’ll be home and will clear out the cabinet under the sink.' },
  dishwasher: { text: 'Yes, about an inch of water is still sitting in there. Photo of the filter attached.', photo: 'dishwasher-filter.jpg' },
  'hvac-filters': { text: '10 AM–noon works for me.' },
  'smoke-alarms': { text: 'Thursday after 5 works, I’ll be home.' },
  fan: { text: 'Only when the fan runs on high. On low it’s quiet, and the light is fine.' },
  'water-heater': { text: 'I’m back Friday. 1–3 PM works, or I can leave a key with my neighbor.' },
};
export const TENANT_REPLIES = ['Okay, sounds good. Thanks for the update.', 'That works for me. Just text me before anyone comes over.', 'Will do, thanks!'];
export const LANDLORD_REPLIES = ['Thanks for letting me know. I’ll look at it today.', 'Got it. You’ll get a message as soon as a visit is booked.', 'Thanks, that helps. I’ll follow up with the pro.'];
/** What a pro says to a tenant: the visit, never the price */
export const VISIT_REPLIES = ['Thanks, that helps us plan the visit.', 'Got it. We’ll text when we’re on the way.', 'Perfect, see you then.'];
