import { createSignal, loadJson, saveJson } from '../prototype/store';
import { openChat } from '../prototype/agentChats';
import { getActiveUser, type UserKey } from '../prototype/journeys';
import { chatsFor, convosOf, getChat, isMember, OWNER, partyName, PRO } from './store';
import { currentViewer } from './viewer';

/**
 * Review change: the conversation dock (ConvoDock.tsx). Opening or reopening a conversation from any page (a room's or an
 * appliance's Conversations tab, a project, My Pros) opens it in a panel at the bottom right of that page, above the
 * agent icon, instead of going to Messages; All Messages there goes to the whole list. It stays open as you move
 * between pages, until it's closed. One at a time, and not with the agent's chat (opening one closes the other). Kept
 * for the visit (sessionStorage).
 */
export type DockState = { chatId: string; convoId: string; /** Who's reading it, and the pages it shows on (theirs only) */ viewer: string; user: UserKey };

const KEY = 'hc-convo-dock';
const signal = createSignal();
export const useConvoDockChanged = signal.useChanges;
export const openDock = () => loadJson<DockState | null>('session', KEY, null);

/** Opens a chat's conversation in the dock (no conversation: the one new messages join, else its latest) */
export function openConvoDock(chatId: string, convoId?: string | null, side: 'customer' | 'pro' = 'customer') {
  const chat = getChat(chatId);
  const convos = convosOf(chatId);
  const id = convoId ?? chat?.current ?? convos.at(-1)?.id;
  if (!chat || !id) return false;
  // The signed-in user, or, on a page shared with the homeowner, whoever the chat belongs to
  const me = currentViewer();
  const viewer = isMember(chat, me) ? me : side === 'pro' ? PRO : OWNER;
  openChat(null);
  saveJson('session', KEY, { chatId, convoId: id, viewer, user: getActiveUser() } satisfies DockState);
  signal.emit();
  return true;
}

const proChat = (pro: string) => chatsFor(currentViewer()).find((c) => c.kind === 'pro' && c.members.some((m) => m.id === pro || partyName(m.id) === pro));
export const hasProChat = (pro: string) => !!proChat(pro);
/** Opens your chat with a pro (by id or name) in the dock; false when there's no chat with them yet */
export function openProChat(pro: string) {
  const chat = proChat(pro);
  return chat ? openConvoDock(chat.id) : false;
}

export function closeConvoDock() {
  if (!openDock()) return;
  saveJson('session', KEY, null);
  signal.emit();
}
