import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: Ask Agent (shells/AskAgent.tsx), the agent icon on every signed-in page. Each page has its own chat
 * (a thread, keyed by the page's address: its path and the search that picks what it shows, e.g. ?tab=, ?item=, ?task=),
 * with its history. What you tell the agent in any chat goes into one memory shared by every chat, so a chat on one page
 * knows what was said on another. Kept for the visit (sessionStorage), like the prototype's other stores. Sample replies
 * until the agent answers for real.
 */
export type ChatMessage = { from: 'you' | 'agent'; text: string };
export type ChatThread = { key: string; title: string; path: string; messages: ChatMessage[]; updated: number };
export type Memory = { id: string; text: string; where: string };

const THREADS = 'hc-agent-chats';
const MEMORY = 'hc-agent-memory';
const OPEN = 'hc-agent-chat-open';
const signal = createSignal();
export const useAgentChatsChanged = signal.useChanges;

export const loadThreads = () => loadJson<Record<string, ChatThread>>('session', THREADS, {});
export const loadMemory = () => loadJson<Memory[]>('session', MEMORY, []);
/** The chat open in the panel (its key), kept as you move between pages; null when it's closed */
export const openChatKey = () => loadJson<string | null>('session', OPEN, null);

/** What a page's chat is keyed by: its path and the search params that pick what it shows (not view settings) */
const KEEP = ['tab', 'all', 'item', 'itab', 'task', 'room', 'job', 'case', 'person', 'section', 'home', 'view'];
export function chatKeyFor(pathname: string, search: string) {
  const p = new URLSearchParams(search);
  const kept = KEEP.filter((k) => p.get(k)).map((k) => `${k}=${p.get(k)}`);
  return kept.length ? `${pathname}?${kept.join('&')}` : pathname;
}

export function openChat(key: string | null, page?: { title: string; path: string }) {
  if (key && page) {
    const all = loadThreads();
    const t = all[key];
    // A page's title can change (a renamed property): the chat takes its latest name
    all[key] = t ? { ...t, title: page.title, path: page.path } : { key, title: page.title, path: page.path, messages: [], updated: Date.now() };
    saveJson('session', THREADS, all);
  }
  saveJson('session', OPEN, key);
  signal.emit();
}

const quote = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s);

/** You say something in a chat: it's saved there and in the shared memory, and the agent answers */
export function send(key: string, text: string) {
  const all = loadThreads();
  const t = all[key];
  if (!t || !text.trim()) return;
  const said = text.trim();
  const memory = loadMemory();
  // What it remembers from other pages' chats (the latest), to show it knows them
  const elsewhere = memory.filter((m) => m.where !== t.title);
  const first = t.messages.length === 0;
  const recall = first && elsewhere.length ? ` From your other chats I remember “${quote(elsewhere[elsewhere.length - 1].text)}” (${elsewhere[elsewhere.length - 1].where}), so I’ll keep that in mind.` : '';
  const reply = `Got it. I’ll look into “${quote(said)}” for ${t.title} and answer here.${recall} I’ll remember this in your other chats too.`;
  all[key] = { ...t, messages: [...t.messages, { from: 'you', text: said }, { from: 'agent', text: reply }], updated: Date.now() };
  saveJson('session', THREADS, all);
  saveJson('session', MEMORY, [...memory, { id: `${Date.now()}`, text: said, where: t.title }].slice(-20));
  signal.emit();
}

/** Forget one thing it remembers (in every chat) */
export function forget(id: string) {
  saveJson('session', MEMORY, loadMemory().filter((m) => m.id !== id));
  signal.emit();
}
