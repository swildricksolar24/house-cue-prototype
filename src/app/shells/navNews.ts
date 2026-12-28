import { createSignal, loadJson, saveJson } from '../prototype/store';

/**
 * Review change: what's new behind the side menu's Messages and Calendar buttons, for their red dot (like Help's).
 * Messages: Zephyrline HVAC's latest message; Calendar: the AC repair visit added on Thu Nov 20. Opening the page marks it
 * seen for the visit (sessionStorage). A new user has nothing new. A landlord's and a tenant's Messages have their own dot.
 */
export type NewsKey = 'messages' | 'messages-landlord' | 'messages-tenant' | 'calendar';
const signal = createSignal();
const seen = () => loadJson<NewsKey[]>('session', 'hc-nav-news-seen', []);

export function markSeen(key: NewsKey) {
  if (seen().includes(key)) return;
  saveJson('session', 'hc-nav-news-seen', [...seen(), key]);
  signal.emit();
}

export function useUnseen(key: NewsKey, fresh: boolean) {
  signal.useChanges();
  return !fresh && !seen().includes(key);
}
