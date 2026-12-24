import { createSignal, loadJson, saveJson } from '../prototype/store';
import { homeItemsFor } from '../screens/homeowner/_items';
import { loadRooms, roomNames, type Room } from '../screens/homeowner/_rooms';
import { TODAY } from '../screens/homeowner/_tasks';
import type { LinkTarget } from '../screens/homeowner/_linked-docs';
import { accountHomes } from '../data/sample';

/**
 * Review change: Messages, one model for everyone (the homeowner's Messages, C19; the pro's, V15; the chat with a pro
 * on Finding pros and a pro's page; an appliance's and a room's Conversations). Not a screen.
 *
 * - A **chat** is a set of people, as in Teams: with a pro it's one chat per pro (the relationship); a pro's team has
 *   its own. Anyone in it can add people, choosing the history they get: all of it, the current conversation (from its
 *   start) or none.
 * - Inside a chat, messages fall into **conversations**, one per quote (or a topic). Each has shared links (quote,
 *   project, property, seen by both sides) and each side's own private links (the homeowner's rooms, appliances,
 *   projects and tasks; the pro's own jobs). New messages join the conversation linked last; after a quiet gap the chat
 *   asks which one you're writing about. Any message can be moved to another conversation.
 * - A quote's life: Quoted → Hired (the others Not selected, with the reason the homeowner confirmed) → Closed: open
 *   while the warranty in the quote lasts, then Inactive until either side reopens it (a question, a warranty claim or a
 *   service issue).
 * - Links are kept as the most specific thing (the water heater); its room and property follow from it when shown
 *   (2218 W Palm Ln › Garage › Water Heater), so moving the appliance moves its conversations.
 *
 * Kept for the visit (sessionStorage). Placeholder people and companies (invented). "Today" is Tue, Nov 18, 2026 (TODAY).
 */

export type PartyRole = 'homeowner' | 'household' | 'landlord' | 'tenant' | 'pro' | 'employee';
export type Party = { name: string; role: PartyRole; sub: string; org?: string };

export const PARTIES: Record<string, Party> = {
  marty: { name: 'Marty McFly', role: 'homeowner', sub: 'Homeowner · 2218 W Palm Ln' },
  jennifer: { name: 'Jennifer Parker', role: 'household', sub: 'Household member · 2218 W Palm Ln' },
  zephyrline: { name: 'Zephyrline HVAC', role: 'pro', sub: 'Heating and cooling · Phoenix' },
  'saguaro-air': { name: 'Saguaro Air Pros', role: 'pro', sub: 'Heating and cooling · Glendale' },
  'desert-peak': { name: 'Desert Peak Cooling', role: 'pro', sub: 'Cooling · Phoenix' },
  'mesa-comfort': { name: 'Mesa Comfort Co.', role: 'pro', sub: 'Heating and cooling · Mesa' },
  ocotillo: { name: 'Ocotillo Air Repair', role: 'pro', sub: 'Heating and cooling · Phoenix' },
  'copper-state': { name: 'Copper State Heating & Air', role: 'pro', sub: 'Heating and cooling · Tempe' },
  bluequail: { name: 'Bluequail Air Service', role: 'pro', sub: 'Heating and cooling · Phoenix' },
  copperwick: { name: 'Copperwick Pipe Co.', role: 'pro', sub: 'Plumbing · Phoenix' },
  valley: { name: 'Valley 24/7 Plumbing', role: 'pro', sub: 'Plumbing · Phoenix' },
  dee: { name: 'Dee Romero', role: 'employee', sub: 'Technician · Copperwick Pipe Co.', org: 'copperwick' },
  luis: { name: 'Luis Ortega', role: 'employee', sub: 'Office · Copperwick Pipe Co.', org: 'copperwick' },
  pat: { name: 'Pat L.', role: 'household', sub: 'Household member · 3142 E Example St' },
  dana: { name: 'Dana Whitfield', role: 'homeowner', sub: 'Homeowner · 918 W Coolidge St' },
  corinne: { name: 'Corinne V.', role: 'landlord', sub: 'Property manager (payer) · 1418 E Roosevelt St' },
};
export const partyName = (id: string) => PARTIES[id]?.name ?? id;
/** A line about the chat, as the viewer reads it: their own name becomes You (or you) */
export const asSeenBy = (text: string, viewer: string) => {
  const name = partyName(viewer);
  return text.startsWith(name) ? `You${text.slice(name.length).split(name).join('you')}` : text.split(name).join('you');
};

/** The homeowner and the pro the prototype signs in as */
export const OWNER = 'marty';
export const PRO = 'copperwick';

/** Who can be added to a chat, by the side adding them: the homeowner's household, the pro's team */
export const ADDABLE: Record<string, string[]> = { marty: ['jennifer'], copperwick: ['dee', 'luis'] };

export type History = 'all' | 'current' | 'none';
export type Member = { id: string; history: History; joined: number; /** With `current`: the conversation they see, from its start */ since?: string };
export type Chat = { id: string; kind: 'pro' | 'team'; members: Member[]; /** The conversation new messages join */ current?: string; /** When someone last chose or confirmed it */ confirmed?: number };

export type ConvoStatus = 'quoted' | 'hired' | 'not-selected' | 'closed' | 'open';
export type ReopenWhy = 'question' | 'warranty' | 'service' | 'follow-up';
export const REOPEN_LABEL: Record<ReopenWhy, string> = {
  question: 'A question or clarification',
  warranty: 'A warranty claim',
  service: 'A service issue',
  'follow-up': 'A follow-up on this job',
};

export type Conversation = {
  id: string;
  chatId: string;
  title: string;
  /** Shared links, seen by both sides. Review change: a quote has no project until its vendor is chosen (choosePro) */
  quote?: string;
  project?: string;
  /** The property, by id (the homeowner's) or as an address (a pro's customer) */
  property?: string;
  /** Each side's own links: the customer's (rooms, appliances, projects, tasks) and the pro's (their jobs) */
  links: { customer: LinkTarget[]; pro: LinkTarget[] };
  status: ConvoStatus;
  /** The quote's price and how long it's good for (YYYY-MM-DD) */
  price?: number;
  validUntil?: string;
  /** From the quote, e.g. "1-year labor"; the conversation stays open until it ends */
  warranty?: { label: string; until?: string };
  closedOn?: string;
  /** Not selected: why, as the homeowner confirmed it (the pro sees it) */
  reason?: string;
  /** The homeowner declined this quote; no other was chosen */
  declined?: boolean;
  reopened?: { why: ReopenWhy; on: string; by: string; claim?: string };
};

export type Message = {
  id: string;
  chatId: string;
  convoId: string;
  /** A party id, 'agent' (the homeowner's HouseCue agent) or 'system' (a line about the chat itself) */
  from: string;
  text: string;
  at: number;
  /** The Spanish translation (the pro's Translate) */
  es?: string;
  photo?: string;
  /** The homeowner's agent sent it in their name: both sides see that it did */
  byAgent?: boolean;
  /** Agent lines only one side sees */
  only?: string;
  /** A system line the pro is notified of too (a changed request, V23 Notification center) */
  notice?: boolean;
  /** A logged call (the pro's Call) */
  call?: boolean;
  /** Your Questions (questions/store.ts): the ones it asks, on the conversation's quote; the answers show with it */
  questions?: string[];
};

type State = { v: number; chats: Chat[]; convos: Conversation[]; messages: Message[]; /** Pros met this visit (Finding pros) */ parties?: Record<string, Party> };

const KEY = 'hc-messages';
const VERSION = 4;
const signal = createSignal();
export const useMessagesChanged = () => signal.useChanges();

/* ---------------- Sample ---------------- */

const at = (day: string, time = '9:00') => {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(`${day}T00:00:00`);
  d.setHours(h, m);
  return d.getTime();
};
let seq = 0;
const msg = (chatId: string, convoId: string, from: string, text: string, when: number, extra: Partial<Message> = {}): Message => ({
  id: `m${++seq}`,
  chatId,
  convoId,
  from,
  text,
  at: when,
  ...extra,
});
const item = (id: string, label: string): LinkTarget => ({ kind: 'item', id, label });
const proJob = (id: string, label: string): LinkTarget => ({ kind: 'job', id, label });
const members = (...ids: string[]): Member[] => ids.map((id) => ({ id, history: 'all', joined: 0 }));

function sample(): State {
  seq = 0;
  const AC = { quote: 'Q-3104', property: 'palm', validUntil: '2026-11-21' };
  const acLinks = { customer: [item('ac', 'AC / Heat Pump')], pro: [] };
  const acQuote = (chat: string, pro: string, price: number, earliest: string, covers: string, warranty?: string): [Conversation, Message] => [
    { id: `${chat}-ac`, chatId: chat, title: 'AC not cooling', ...AC, links: acLinks, status: 'quoted', price, ...(warranty ? { warranty: { label: warranty } } : {}) },
    msg(chat, `${chat}-ac`, pro, `Thanks for the request! My quote is $${price} for ${covers}. The earliest I can come out is ${earliest}.`, at('2026-11-15', '10:02')),
  ];
  const convos: Conversation[] = [];
  const messages: Message[] = [];
  const add = ([c, m]: [Conversation, Message]) => (convos.push(c), messages.push(m));

  // Zephyrline: the AC quote, and last year's furnace tune-up (its 90-day labor warranty is over: Inactive)
  add(acQuote('zephyrline', 'zephyrline', 189, 'Thu, Nov 20', 'diagnosis and repair, parts extra if needed'));
  messages.push(
    msg('zephyrline', 'zephyrline-ac', OWNER, 'Do you carry capacitors for a Trane XR14?', at('2026-11-15', '10:20')),
    msg('zephyrline', 'zephyrline-ac', 'zephyrline', 'Yes, we stock them. If that’s the problem it’s fixed on the same visit.', at('2026-11-15', '10:31')),
  );
  convos.push({
    id: 'zephyrline-furnace',
    chatId: 'zephyrline',
    title: 'Furnace tune-up',
    quote: 'Q-2817',
    project: 'PR-3307',
    property: 'palm',
    links: acLinks,
    status: 'closed',
    price: 129,
    closedOn: '2025-10-14',
    warranty: { label: '90-day labor', until: '2026-01-12' },
  });
  messages.push(
    msg('zephyrline', 'zephyrline-furnace', 'zephyrline', 'All done. New filter, the coils are clean and the heat strips test fine. You’re set for winter.', at('2025-10-14', '15:40')),
    msg('zephyrline', 'zephyrline-furnace', OWNER, 'Thanks, it’s running quieter already.', at('2025-10-14', '16:05')),
  );
  // The other AC quotes, one chat per pro (pros never share a chat)
  add(acQuote('saguaro-air', 'saguaro-air', 165, 'Wed, Nov 19', 'diagnosis and repair, capacitor included'));
  messages.push(
    msg('saguaro-air', 'saguaro-air-ac', 'saguaro-air', 'Hi! Is the outside unit making any clicking or humming sounds?', at('2026-11-15', '11:10')),
    msg('saguaro-air', 'saguaro-air-ac', OWNER, 'No clicking, just warm air upstairs.', at('2026-11-15', '11:24')),
    msg('saguaro-air', 'saguaro-air-ac', 'agent', 'I’ve added the model and last service date to the brief so they have it.', at('2026-11-15', '11:25'), { only: OWNER }),
  );
  add(acQuote('ocotillo', 'ocotillo', 175, 'Thu, Nov 20', 'diagnosis and repair, parts extra if needed'));
  add(acQuote('mesa-comfort', 'mesa-comfort', 215, 'Mon, Nov 24', 'diagnosis and repair (revised from $285)'));
  add(acQuote('copper-state', 'copper-state', 199, 'Fri, Nov 14', 'diagnosis and repair', '1-year parts and labor'));
  add(acQuote('desert-peak', 'desert-peak', 210, 'Fri, Nov 21', 'diagnosis and repair', '90-day labor'));

  // Copperwick (the sample pro, also seen from the pro's side): the flush quote, today's disposal job (Dee added),
  // the softener install (still under its 1-year labor warranty) and an old faucet repair (no warranty: Inactive)
  convos.push(
    { id: 'cw-flush', chatId: 'copperwick', title: 'Water heater flush', quote: 'Q-3109', property: 'palm', links: { customer: [item('water-heater', 'Water Heater')], pro: [] }, status: 'quoted', price: 149, validUntil: '2026-11-19' },
    { id: 'cw-disposal', chatId: 'copperwick', title: 'Garbage disposal grinding', quote: 'Q-3092', project: 'PR-4071', property: 'palm', links: { customer: [item('garbage-disposal', 'Garbage Disposal')], pro: [] }, status: 'hired', price: 125, warranty: { label: '90-day labor' } },
    { id: 'cw-softener', chatId: 'copperwick', title: 'Water softener install', quote: 'Q-2633', project: 'PR-2950', property: 'palm', links: { customer: [item('water-softener', 'Water Softener')], pro: [] }, status: 'closed', price: 1480, closedOn: '2026-03-04', warranty: { label: '1-year labor', until: '2027-03-04' } },
    { id: 'cw-faucet', chatId: 'copperwick', title: 'Kitchen faucet leak', quote: 'Q-1820', project: 'PR-1904', property: 'palm', links: { customer: [{ kind: 'room', id: 'kitchen', label: 'Kitchen' }], pro: [] }, status: 'closed', price: 95, closedOn: '2024-08-20' },
  );
  messages.push(
    msg('copperwick', 'cw-faucet', 'copperwick', 'Fixed: the cartridge was worn. Replaced it and checked the supply lines.', at('2024-08-20', '13:15')),
    msg('copperwick', 'cw-faucet', OWNER, 'Great, no more drip. Thanks!', at('2024-08-20', '14:02')),
    msg('copperwick', 'cw-softener', 'copperwick', 'Install’s done. Salt is topped up and it regenerates at 2 AM.', at('2026-03-04', '16:10')),
    msg('copperwick', 'cw-softener', OWNER, 'The water feels great already, thank you.', at('2026-03-04', '18:30')),
    msg('copperwick', 'cw-flush', 'copperwick', 'Thanks for the request! My quote is $149 for a full flush and an anode check. I can come Thu, Nov 20.', at('2026-11-12', '9:40')),
    msg('copperwick', 'cw-flush', OWNER, 'Does that include checking the anode rod?', at('2026-11-12', '10:05')),
    msg('copperwick', 'cw-flush', 'copperwick', 'Yes, and I’ll tell you if it needs replacing before doing anything.', at('2026-11-12', '10:12')),
    msg('copperwick', 'cw-flush', OWNER, 'One more question before I choose:', at('2026-11-17', '19:20'), { questions: ['wf-valve'], notice: true }),
    msg('copperwick', 'cw-disposal', 'system', 'Marty McFly hired Copperwick Pipe Co. · $125', at('2026-11-16', '17:00')),
    msg('copperwick', 'cw-disposal', 'copperwick', 'Booked for today, 2–4 PM. Dee Romero is your technician; I’ve added Dee to this chat.', at('2026-11-17', '8:30')),
    msg('copperwick', 'cw-disposal', 'system', 'Copperwick Pipe Co. added Dee Romero. They see this conversation, from its start.', at('2026-11-17', '8:31')),
    msg('copperwick', 'cw-disposal', 'dee', 'Hi, I’m Dee. I’ll message when I’m on the way.', at('2026-11-17', '8:45')),
  );
  // Valley 24/7: the other flush quote
  convos.push({ id: 'valley-flush', chatId: 'valley', title: 'Water heater flush', quote: 'Q-3109', property: 'palm', links: { customer: [item('water-heater', 'Water Heater')], pro: [] }, status: 'quoted', price: 175, validUntil: '2026-11-19' });
  messages.push(msg('valley', 'valley-flush', 'valley', 'My quote is $175 for the flush. I can come Wed, Nov 19, 7–9 AM.', at('2026-11-13', '8:15')));
  messages.push(msg('valley', 'valley-flush', OWNER, '2 questions about your quote:', at('2026-11-17', '19:20'), { questions: ['wf-anode', 'wf-valve'] }), msg('valley', 'valley-flush', 'system', 'Valley 24/7 Plumbing answered 2 questions. They’re on the quote.', at('2026-11-17', '20:05')));

  // The pro's other customers (from the pro's Messages, V15): Pat L. (water heater repair), Dana (a faucet under
  // warranty and a repipe estimate) and Corinne V. (the rental's sink); and the pro's team chat
  const PAT = '3142 E Example St, Phoenix';
  convos.push(
    { id: 'pat-wh', chatId: 'pat', title: 'Water heater repair', quote: 'Q-3088', project: 'PR-4019', property: PAT, links: { customer: [], pro: [proJob('water-heater', 'Water heater repair')] }, status: 'hired', price: 240, warranty: { label: '1-year labor' } },
    { id: 'dana-faucet', chatId: 'dana', title: 'Faucet replacement', quote: 'Q-2990', project: 'PR-3941', property: '918 W Coolidge St, Phoenix', links: { customer: [], pro: [] }, status: 'closed', price: 310, closedOn: '2026-11-10', warranty: { label: '1-year labor', until: '2027-11-10' } },
    { id: 'dana-repipe', chatId: 'dana', title: 'Estimate: repipe', quote: 'Q-3101', property: '918 W Coolidge St, Phoenix', links: { customer: [], pro: [] }, status: 'quoted', price: 6800, validUntil: '2026-11-29' },
    { id: 'corinne-sink', chatId: 'corinne', title: 'Kitchen sink · P-trap', quote: 'Q-3060', project: 'PR-3988', property: '1418 E Roosevelt St, Unit A', links: { customer: [], pro: [proJob('sink', 'Kitchen sink · P-trap')] }, status: 'hired', price: 165 },
    { id: 'team-week', chatId: 'team', title: 'This week’s schedule', links: { customer: [], pro: [] }, status: 'open' },
    { id: 'team-wh', chatId: 'team', title: 'Water heater repair · Pat L.', links: { customer: [], pro: [proJob('water-heater', 'Water heater repair')] }, status: 'open' },
  );
  messages.push(
    msg('pat', 'pat-wh', 'pat', 'Is 9 AM still good? The gate code is in your job details.', at('2026-11-18', '9:12'), { es: '¿Sigue bien a las 9 AM? El código del portón está en los detalles del trabajo.' }),
    msg('pat', 'pat-wh', PRO, 'Yes. Leaving at 8:35.', at('2026-11-18', '9:14')),
    msg('pat', 'pat-wh', 'agent', 'It’s a 50 gal electric heater, 9 years old, last flushed March 2025.', at('2026-11-18', '9:15'), { es: 'Es un calentador eléctrico de 50 galones, de 9 años, purgado por última vez en marzo de 2025.', only: PRO }),
    msg('dana', 'dana-faucet', 'dana', 'The new faucet works great. Thanks for cleaning up.', at('2026-11-17', '18:20'), { es: 'El grifo nuevo funciona muy bien. Gracias por limpiar.' }),
    msg('dana', 'dana-faucet', PRO, 'Glad to hear it. Your warranty is in the job record.', at('2026-11-17', '18:42')),
    msg('dana', 'dana-repipe', 'dana', 'Can you look at the whole house next week?', at('2026-11-15', '12:05'), { es: '¿Puede revisar toda la casa la próxima semana?' }),
    msg('corinne', 'corinne-sink', 'corinne', 'The tenant has the notice. Send any change order to me before you start.', at('2026-11-11', '16:00'), { es: 'La inquilina tiene el aviso. Envíeme cualquier orden de cambio antes de empezar.' }),
    msg('team', 'team-week', 'luis', 'Thursday is full. I moved the Coolidge repipe walkthrough to Friday 1 PM.', at('2026-11-17', '7:50')),
    msg('team', 'team-week', 'dee', 'Got it. I’ll take the disposal on Palm Ln today.', at('2026-11-17', '8:02')),
    msg('team', 'team-wh', PRO, 'Pat’s heater is a 50 gal Rheem electric. Bring a 4500 W element and a thermostat.', at('2026-11-18', '7:30')),
  );

  const chats: Chat[] = [
    { id: 'zephyrline', kind: 'pro', members: members(OWNER, 'zephyrline'), current: 'zephyrline-ac' },
    { id: 'saguaro-air', kind: 'pro', members: members(OWNER, 'saguaro-air'), current: 'saguaro-air-ac' },
    { id: 'ocotillo', kind: 'pro', members: members(OWNER, 'ocotillo'), current: 'ocotillo-ac' },
    { id: 'mesa-comfort', kind: 'pro', members: members(OWNER, 'mesa-comfort'), current: 'mesa-comfort-ac' },
    { id: 'copper-state', kind: 'pro', members: members(OWNER, 'copper-state'), current: 'copper-state-ac' },
    { id: 'desert-peak', kind: 'pro', members: members(OWNER, 'desert-peak'), current: 'desert-peak-ac' },
    {
      id: 'copperwick',
      kind: 'pro',
      members: [...members(OWNER, PRO), { id: 'dee', history: 'current', since: 'cw-disposal', joined: at('2026-11-17', '8:31') }],
      current: 'cw-disposal',
    },
    { id: 'valley', kind: 'pro', members: members(OWNER, 'valley'), current: 'valley-flush' },
    { id: 'pat', kind: 'pro', members: members('pat', PRO), current: 'pat-wh' },
    { id: 'dana', kind: 'pro', members: members('dana', PRO), current: 'dana-repipe' },
    { id: 'corinne', kind: 'pro', members: members('corinne', PRO), current: 'corinne-sink' },
    { id: 'team', kind: 'team', members: members(PRO, 'dee', 'luis'), current: 'team-week' },
  ];
  return { v: VERSION, chats, convos, messages };
}

/* ---------------- Reading ---------------- */

let cache: State | null = null;
function state(): State {
  if (cache) return cache;
  const saved = loadJson<State | null>('session', KEY, null);
  cache = saved && saved.v === VERSION ? saved : sample();
  Object.assign(PARTIES, cache.parties ?? {});
  return cache;
}
function save(next: State) {
  cache = next;
  saveJson('session', KEY, next);
  signal.emit();
}
/** Back to the sample (a sign-out or a new profile clears the visit's messages) */
export function resetMessages() {
  cache = null;
  saveJson('session', KEY, null);
  signal.emit();
}

export const getChat = (id: string | null | undefined) => state().chats.find((c) => c.id === id);
export const getConvo = (id: string | null | undefined) => state().convos.find((c) => c.id === id);
export const convosOf = (chatId: string) => state().convos.filter((c) => c.chatId === chatId);
export const isMember = (chat: Chat, party: string) => chat.members.some((m) => m.id === party);

/** The messages someone sees in a chat: all, the conversation they were added with, or only since they joined */
export function messagesOf(chatId: string, viewer: string): Message[] {
  const chat = getChat(chatId);
  const me = chat?.members.find((m) => m.id === viewer);
  return state()
    .messages.filter((m) => m.chatId === chatId && (!m.only || m.only === viewer))
    .filter((m) => !me || me.history === 'all' || (me.history === 'current' ? m.convoId === me.since || m.at >= me.joined : m.at >= me.joined))
    .sort((a, b) => a.at - b.at);
}
export const lastMessage = (chatId: string, viewer: string) => messagesOf(chatId, viewer).at(-1);

/** The chats someone is in, newest first */
export function chatsFor(viewer: string): Chat[] {
  return state()
    .chats.filter((c) => isMember(c, viewer))
    .sort((a, b) => (lastMessage(b.id, viewer)?.at ?? 0) - (lastMessage(a.id, viewer)?.at ?? 0));
}

/** The other side of a chat, as its name: the pro for the homeowner, the customer for the pro, the team's name */
export function chatTitle(chat: Chat, viewer: string): string {
  if (chat.kind === 'team') return `${partyName(PRO)} team`;
  const other = chat.members.find((m) => m.id !== viewer && PARTIES[m.id]?.role !== 'employee' && PARTIES[m.id]?.role !== 'household');
  return partyName(other?.id ?? chat.members[0].id);
}
export function chatSub(chat: Chat, viewer: string): string {
  if (chat.kind === 'team') return `${chat.members.length} people`;
  const other = chat.members.find((m) => m.id !== viewer && PARTIES[m.id]?.role !== 'employee' && PARTIES[m.id]?.role !== 'household');
  return PARTIES[other?.id ?? '']?.sub ?? '';
}

/** Where a conversation stands: its pill, and whether it takes new messages */
export function convoState(c: Conversation): { label: string; tone: 'info' | 'success' | 'neutral' | 'warning'; active: boolean; note?: string } {
  if (c.reopened) return { label: 'Reopened', tone: 'warning', active: true, note: `Reopened for ${REOPEN_LABEL[c.reopened.why].replace(/^A /, 'a ').toLowerCase()}` };
  switch (c.status) {
    case 'quoted':
      return { label: c.price ? 'Quoted' : 'Quote request', tone: 'info', active: true, note: c.validUntil ? `Quote valid until ${dayShort(c.validUntil)}` : undefined };
    case 'hired':
      return { label: 'Hired', tone: 'success', active: true, note: c.warranty ? `${c.warranty.label} warranty once it’s done` : undefined };
    case 'not-selected':
      return { label: c.declined ? 'Declined' : 'Not selected', tone: 'neutral', active: false };
    case 'open':
      return { label: 'Open', tone: 'info', active: true };
    case 'closed':
      return c.warranty?.until && c.warranty.until >= TODAY
        ? { label: 'Under warranty', tone: 'success', active: true, note: `${c.warranty.label} warranty until ${dayShort(c.warranty.until, true)}` }
        : { label: 'Inactive', tone: 'neutral', active: false, note: c.warranty?.until ? `Its ${c.warranty.label} warranty ended ${dayShort(c.warranty.until, true)}` : 'No warranty on this job' };
  }
}
/** Not selected can be undone while the quote is still good */
export const canUndoNotSelected = (c: Conversation) => c.status === 'not-selected' && !c.declined && !!c.validUntil && c.validUntil >= TODAY;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayShort = (day: string, withYear = false) => {
  const [y, m, d] = day.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}${withYear || y !== Number(TODAY.slice(0, 4)) ? `, ${y}` : ''}`;
};
/** "9:12 AM" today, "Nov 15" this year, "Aug 20, 2024" before */
export function timeLabel(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${d.getFullYear() !== now.getFullYear() ? `, ${d.getFullYear()}` : ''}`;
}
export const fullTime = (ms: number) => {
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};

/** How long a chat can sit quiet before it asks which conversation you're writing about */
export const QUIET_MS = 4 * 60 * 60 * 1000;
export function needsAsk(chat: Chat, viewer: string): boolean {
  const current = getConvo(chat.current);
  if (!current || !convoState(current).active) return true;
  const last = Math.max(lastMessage(chat.id, viewer)?.at ?? 0, chat.confirmed ?? 0);
  return Date.now() - last > QUIET_MS;
}

/* ---------------- Links ---------------- */

/** A property's address, from its id (the homeowner's homes) or as written (a pro's customer) */
export const propertyLabel = (p?: string) => (p ? (accountHomes.find((h) => h.id === p)?.address ?? p) : '');

/**
 * A link and the things above it, as names: 2218 W Palm Ln › Garage › Water Heater. Only the most specific thing is
 * kept; its room and property are worked out now, so an appliance that moves takes its conversations with it.
 */
export function linkPath(l: LinkTarget, property: string | undefined, fresh: boolean): string[] {
  const items = homeItemsFor(fresh);
  const it = l.kind === 'item' ? items.find((i) => i.id === l.id) : l.itemId ? items.find((i) => i.id === l.itemId) : undefined;
  const room = l.kind === 'room' ? l.label : it?.where ?? l.room;
  const parts = [propertyLabel(property), room, l.kind !== 'room' ? it?.name : undefined, l.kind === 'job' || l.kind === 'task' ? l.label : undefined];
  return parts.filter((p, i): p is string => !!p && parts.indexOf(p) === i);
}

/** The rooms a link sits in (by name), and the appliance it's about */
function placeOf(l: LinkTarget, fresh: boolean): { room?: string; itemId?: string } {
  const items = homeItemsFor(fresh);
  if (l.kind === 'room') return { room: l.label };
  const id = l.kind === 'item' ? l.id : l.itemId;
  const it = items.find((i) => i.id === id);
  return { room: it?.where ?? l.room, itemId: it?.id };
}

/** The homeowner's conversations about an appliance (linked to it, or to a project or task on it) */
export const convosForItem = (itemId: string, fresh: boolean) =>
  fresh ? [] : state().convos.filter((c) => c.links.customer.some((l) => placeOf(l, fresh).itemId === itemId));

/** Review change (task page): the homeowner's conversations about a task: linked to it, its project or its appliance */
export const convosForTask = (taskId: string, fresh: boolean, itemId?: string, projectId?: string) =>
  fresh
    ? []
    : state().convos.filter((c) =>
        c.links.customer.some((l) => (l.kind === 'task' && l.id === taskId) || (!!projectId && l.kind === 'job' && l.id === projectId) || (!!itemId && placeOf(l, fresh).itemId === itemId)),
      );

/** Review change (project page): the homeowner's conversations about a project: its quotes' (Q-####) and its own (PR-####) */
export const convosForProject = (ref: string, quoteId: string | undefined, fresh: boolean) =>
  fresh
    ? // A new homeowner has only the conversations started from their own requests
      state().convos.filter((c) => c.project === ref || (!!quoteId && c.quote === quoteId))
    : state().convos.filter((c) => c.chatId !== 'pat' && c.chatId !== 'dana' && (c.project === ref || (!!quoteId && c.quote === quoteId) || c.links.customer.some((l) => l.kind === 'job' && l.id === ref)));

/** The homeowner's conversations about a room: linked to it, or to one of its appliances, projects or tasks */
export function convosForRoom(room: Room, fresh: boolean) {
  if (fresh) return [];
  const names = roomNames(room).map((n) => n.toLowerCase());
  return state().convos.filter((c) =>
    c.links.customer.some((l) => (l.kind === 'room' ? l.id === room.id : names.includes((placeOf(l, fresh).room ?? '').toLowerCase()))),
  );
}
/** Whether a room (by id) is still a room of the home: a link to a removed room reads as its name only */
export const roomExists = (id: string, fresh: boolean) => loadRooms(fresh).some((r) => r.id === id);

/* ---------------- Changing ---------------- */

const put = (fn: (s: State) => State) => save(fn(structuredClone(state())));
const newId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const sys = (s: State, chatId: string, convoId: string, text: string) => s.messages.push(msg(chatId, convoId, 'system', text, Date.now(), { id: newId('m') }));

/** Sends a message to a conversation (and makes it the one new messages join) */
export function sendMessage(chatId: string, convoId: string, from: string, text: string, extra: Partial<Message> = {}) {
  put((s) => {
    s.messages.push({ id: newId('m'), chatId, convoId, from, text, at: Date.now(), ...extra });
    const chat = s.chats.find((c) => c.id === chatId);
    if (chat) (chat.current = convoId), (chat.confirmed = Date.now());
    return s;
  });
}

/** Tells the other side something changed, as a line in the conversation (it doesn't move the chat to it) */
export const notify = (chatId: string, convoId: string, text: string) => put((s) => (s.messages.push(msg(chatId, convoId, 'system', text, Date.now(), { id: newId('m'), notice: true })), s));
/** What someone has been notified of, newest first */
export const noticesFor = (viewer: string) =>
  chatsFor(viewer)
    .flatMap((c) => messagesOf(c.id, viewer))
    .filter((m) => m.notice)
    .sort((a, b) => b.at - a.at);

/** Chooses which conversation new messages join (the chat's question, or the label above the message box) */
export function setCurrent(chatId: string, convoId: string) {
  put((s) => {
    const chat = s.chats.find((c) => c.id === chatId);
    if (chat) (chat.current = convoId), (chat.confirmed = Date.now());
    return s;
  });
}

/** Starts a conversation in a chat, with its links; new messages join it */
export function newConversation(chatId: string, by: string, title: string, links: LinkTarget[], side: 'customer' | 'pro', property?: string): string {
  const id = newId('c');
  put((s) => {
    const chat = s.chats.find((c) => c.id === chatId);
    const prop = property ?? s.convos.find((c) => c.chatId === chatId && c.property)?.property;
    s.convos.push({ id, chatId, title, property: prop, links: { customer: side === 'customer' ? links : [], pro: side === 'pro' ? links : [] }, status: 'open' });
    if (chat) (chat.current = id), (chat.confirmed = Date.now());
    sys(s, chatId, id, `${partyName(by)} started “${title}”.`);
    return s;
  });
  return id;
}

/** Moves one message to another conversation of the chat */
export const moveMessage = (msgId: string, convoId: string) =>
  put((s) => {
    const m = s.messages.find((x) => x.id === msgId);
    if (m) m.convoId = convoId;
    return s;
  });

/** Changes one side's own links on a conversation (the other side's stay as they are) */
export const setLinks = (convoId: string, side: 'customer' | 'pro', links: LinkTarget[], title?: string) =>
  put((s) => {
    const c = s.convos.find((x) => x.id === convoId);
    if (c) {
      c.links[side] = links;
      if (title?.trim()) c.title = title.trim();
    }
    return s;
  });

/** Adds someone to a chat with the history they get */
export function addMember(chatId: string, party: string, history: History, by: string) {
  put((s) => {
    const chat = s.chats.find((c) => c.id === chatId);
    if (!chat || chat.members.some((m) => m.id === party)) return s;
    const current = chat.current ?? s.convos.find((c) => c.chatId === chatId)?.id ?? '';
    chat.members.push({ id: party, history, joined: Date.now(), ...(history === 'current' ? { since: current } : {}) });
    const sees = history === 'all' ? 'They see the whole chat.' : history === 'current' ? 'They see this conversation, from its start.' : 'They see new messages only.';
    sys(s, chatId, current, `${partyName(by)} added ${partyName(party)}. ${sees}`);
    return s;
  });
}

/** Removes someone from a chat */
export const removeMember = (chatId: string, party: string, by: string) =>
  put((s) => {
    const chat = s.chats.find((c) => c.id === chatId);
    if (!chat) return s;
    chat.members = chat.members.filter((m) => m.id !== party);
    sys(s, chatId, chat.current ?? '', `${partyName(by)} removed ${partyName(party)}.`);
    return s;
  });

/** Reopens an inactive conversation, saying why; a warranty claim or service issue also opens a claim on the project */
export function reopenConversation(convoId: string, why: ReopenWhy, note: string, by: string): string | undefined {
  let claim: string | undefined;
  put((s) => {
    const c = s.convos.find((x) => x.id === convoId);
    if (!c) return s;
    claim = why === 'warranty' || why === 'service' ? `CL-${5000 + Math.floor(Math.random() * 4000)}` : undefined;
    c.reopened = { why, on: TODAY, by, ...(claim ? { claim } : {}) };
    sys(s, c.chatId, c.id, `${partyName(by)} reopened this conversation: ${REOPEN_LABEL[why].replace(/^A /, 'a ').toLowerCase()}.${claim ? ` Claim ${claim} is open on ${c.project}.` : ''}`);
    if (note.trim()) s.messages.push({ id: newId('m'), chatId: c.chatId, convoId: c.id, from: by, text: note.trim(), at: Date.now() + 1 });
    const chat = s.chats.find((x) => x.id === c.chatId);
    if (chat) (chat.current = c.id), (chat.confirmed = Date.now());
    return s;
  });
  return claim;
}

/** Closes a reopened conversation again (back to Inactive, or Under warranty) */
export const closeReopened = (convoId: string, by: string) =>
  put((s) => {
    const c = s.convos.find((x) => x.id === convoId);
    if (!c) return s;
    delete c.reopened;
    sys(s, c.chatId, c.id, `${partyName(by)} closed this conversation again.`);
    return s;
  });

/** A pro not in the sample (found on Finding pros), kept for the visit so their chat keeps its name */
export function registerParty(id: string, party: Party) {
  if (PARTIES[id]) return;
  PARTIES[id] = party;
  put((s) => ((s.parties = { ...(s.parties ?? {}), [id]: party }), s));
}

/** The quote's conversations on a request, one per pro (Q-3104: the AC) */
export const quoteConvos = (quote: string) => state().convos.filter((c) => c.quote === quote && c.chatId !== 'pat' && c.chatId !== 'dana');

/** The conversation with a pro about a request, made when it's first needed (Message on Finding pros) */
export function ensureQuoteConvo(pro: string, quote: string, title: string, opening: { from: string; text: string }[], /** A project's own pro, already hired */ hired?: { project: string }): { chatId: string; convoId: string } {
  const s0 = state();
  const chat = s0.chats.find((c) => c.kind === 'pro' && isMember(c, OWNER) && isMember(c, pro));
  const convo = chat && s0.convos.find((c) => c.chatId === chat.id && c.quote === quote);
  if (chat && convo) return { chatId: chat.id, convoId: convo.id };
  const chatId = chat?.id ?? pro;
  const convoId = `${chatId}-${quote.toLowerCase()}`;
  put((s) => {
    if (!s.chats.some((c) => c.id === chatId)) s.chats.push({ id: chatId, kind: 'pro', members: members(OWNER, pro), current: convoId });
    const sibling = s.convos.find((c) => c.quote === quote);
    s.convos.push({ id: convoId, chatId, title, quote, project: hired?.project, property: sibling?.property ?? 'palm', links: { customer: sibling?.links.customer ?? [], pro: [] }, status: hired ? 'hired' : 'quoted', validUntil: sibling?.validUntil });
    opening.forEach((o, i) => s.messages.push({ id: newId('m'), chatId, convoId, from: o.from, text: o.text, at: Date.now() - 60_000 + i, ...(o.from === 'agent' ? { only: OWNER } : {}) }));
    return s;
  });
  return { chatId, convoId };
}

/**
 * Chooses a pro on a request: their conversation is Hired; every other pro's is Not selected, and each sees the reason
 * the homeowner confirmed (the agent drafts it on Compare quotes, C14).
 */
export function choosePro(quote: string, chosenPro: string, reasons: Record<string, string>, /** The project it becomes (PR-####) */ project?: string) {
  put((s) => {
    for (const c of s.convos.filter((x) => x.quote === quote)) {
      const chat = s.chats.find((x) => x.id === c.chatId);
      const pro = chat?.members.find((m) => PARTIES[m.id]?.role === 'pro')?.id;
      if (!chat || !pro || !isMember(chat, OWNER)) continue;
      if (pro === chosenPro) {
        c.status = 'hired';
        if (project) c.project = project;
        delete c.reason;
        sys(s, c.chatId, c.id, `${partyName(OWNER)} hired ${partyName(pro)}${c.price ? ` · $${c.price}` : ''}.`);
        s.messages.push({ id: newId('m'), chatId: c.chatId, convoId: c.id, from: pro, text: 'Thanks for choosing us! We’ll confirm the visit time shortly.', at: Date.now() + 2 });
        chat.current = c.id;
      } else if (c.status === 'quoted') {
        c.status = 'not-selected';
        c.reason = reasons[pro] ?? 'We went with another pro this time.';
        sys(s, c.chatId, c.id, `${partyName(OWNER)} chose another pro. Reason sent to ${partyName(pro)}: “${c.reason}”`);
      }
    }
    return s;
  });
}

/** The chosen pro fell through: their conversation closes as Not selected and the others' quotes are open again */
export function reopenQuote(quote: string) {
  put((s) => {
    for (const c of s.convos.filter((x) => x.quote === quote)) {
      const chat = s.chats.find((x) => x.id === c.chatId);
      if (!chat || !isMember(chat, OWNER)) continue;
      if (c.status === 'hired') {
        c.status = 'not-selected';
        c.reason = 'The visit was cancelled.';
        delete c.project;
        sys(s, c.chatId, c.id, `${partyName(OWNER)} cancelled the visit and reopened the quote.`);
      } else if (c.status === 'not-selected' && !c.declined) {
        c.status = 'quoted';
        delete c.reason;
        sys(s, c.chatId, c.id, `${partyName(OWNER)} reopened the quote. This one is open again.`);
      }
    }
    return s;
  });
}

/** The homeowner's word on one quote, with why: it's behind (still open), declined, or back in after all. The pro is notified */
export function tellAboutQuote(convoId: string, what: 'behind' | 'declined' | 'undo', why = '') {
  put((s) => {
    const c = s.convos.find((x) => x.id === convoId);
    if (!c) return s;
    if (what === 'declined') (c.status = 'not-selected'), (c.declined = true), (c.reason = why);
    else (c.status = 'quoted'), delete c.declined, delete c.reason;
    const text = { behind: `${partyName(OWNER)} said this quote is behind the others. Why: “${why}” It’s still open, so it can be changed.`, declined: `${partyName(OWNER)} declined this quote. Why: “${why}”`, undo: `${partyName(OWNER)} took back declining this quote. It’s open again.` }[what];
    s.messages.push(msg(c.chatId, c.id, 'system', text, Date.now(), { id: newId('m'), notice: true }));
    return s;
  });
}

/** The pro sent a quote, or changed it: the price is on the conversation, with a line from them */
export function quoteSent(chatId: string, convoId: string, from: string, price: number, text: string) {
  put((s) => {
    const c = s.convos.find((x) => x.id === convoId);
    if (c) c.price = price;
    return s;
  });
  sendMessage(chatId, convoId, from, text);
}

/** Undoes Not selected while the quote is still good (e.g. the chosen pro cancels) */
export const undoNotSelected = (convoId: string) =>
  put((s) => {
    const c = s.convos.find((x) => x.id === convoId);
    if (!c) return s;
    c.status = 'quoted';
    delete c.reason;
    sys(s, c.chatId, c.id, `${partyName(OWNER)} took back Not selected. This quote is open again.`);
    return s;
  });

/** The job-day messages drawn for the AC repair (C19, Figma), once Zephyrline is hired */
export function playJobDay(convoId: string) {
  const c = getConvo(convoId);
  if (!c || c.status !== 'hired' || state().messages.some((m) => m.convoId === convoId && m.text.startsWith('On my way'))) return;
  const pro = c.chatId;
  const t = Date.now();
  put((s) => {
    s.messages.push(
      { id: newId('m'), chatId: c.chatId, convoId, from: pro, text: 'On my way, about 12 minutes out.', at: t + 10 },
      { id: newId('m'), chatId: c.chatId, convoId, from: OWNER, text: 'Great, the side gate is open.', at: t + 11 },
      { id: newId('m'), chatId: c.chatId, convoId, from: pro, text: 'Found it: the run capacitor is failing. Photo below. I sent you a change order.', at: t + 12, photo: 'Photo from the pro' },
      { id: newId('m'), chatId: c.chatId, convoId, from: 'agent', text: 'That part fits your Trane XR14, and $185 is in the usual range.', at: t + 13, only: OWNER },
    );
    return s;
  });
}

/** A pro's canned replies, so a sent message gets an answer in the prototype */
const REPLIES = ['Thanks, that helps.', 'Got it. I’ll bring what’s needed just in case.', 'Thanks! I’ll update my quote if anything changes.', 'Sounds good, see you then.'];
let replyAt = 0;
export function replyLater(chatId: string, convoId: string, from: string) {
  window.setTimeout(() => sendMessage(chatId, convoId, from, REPLIES[replyAt++ % REPLIES.length]), 900);
}
