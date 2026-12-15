import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * Placeholder data for the admin console's setup and platform pages (AD29 First super-admin bootstrap, AD30 Provider
 * connections, AD01 Operations overview): the outside services and their connection state. Figma's rows (AD30); what
 * the admin changes (connect, disconnect, test) is kept for the session, so the Operations overview agrees.
 */

export type Provider = {
  id: string;
  name: string;
  usedFor: string;
  /** Status as drawn, while connected */
  status: string;
  tone: StatusTone;
  lastTest: string;
  /** The credential on file, masked */
  key: string;
  /** Who keeps it running */
  owner: string;
};

export const PROVIDERS: Provider[] = [
  {
    id: 'payments',
    name: 'Payments platform',
    usedFor: 'Holds, payouts, instant payout, chargebacks webhook',
    status: 'Connected',
    tone: 'success',
    lastTest: 'Today 9:02',
    key: 'sk_live_••••4f2a',
    owner: 'Finance',
  },
  {
    id: 'checks',
    name: 'Background checks',
    usedFor: 'Vendor checks and re-checks',
    status: 'Connected',
    tone: 'success',
    lastTest: 'Today 9:03',
    key: 'bg_live_••••81c0',
    owner: 'Trust and safety',
  },
  {
    id: 'comms',
    name: 'Communications and AI voice',
    usedFor: 'Email, text, AI calls',
    status: 'Texts pending carrier approval',
    tone: 'warning',
    lastTest: 'Nov 17',
    key: 'cm_live_••••2d97',
    owner: 'Support',
  },
  {
    id: 'email',
    name: 'Email import APIs',
    usedFor: 'Google, Microsoft, Yahoo',
    status: 'Yahoo awaiting approval',
    tone: 'warning',
    lastTest: 'Nov 16',
    key: 'oauth ••••6b3e',
    owner: 'Engineering',
  },
  {
    id: 'smart-home',
    name: 'Smart-home platforms',
    usedFor: 'Google Home, Alexa, Apple Home',
    status: 'Connected',
    tone: 'success',
    lastTest: 'Nov 15',
    key: 'oauth ••••a710',
    owner: 'Engineering',
  },
  {
    id: 'registries',
    name: 'License registries and data feeds',
    usedFor: 'Vendor Network refresh',
    status: 'AZ ROC manual',
    tone: 'neutral',
    lastTest: 'Nov 18',
    key: 'feed ••••0c55',
    owner: 'Trust and safety',
  },
];

/** What the admin changed: providers disconnected, and the last test or connection time */
type PlatformState = { disconnected: string[]; tested: Record<string, string> };

const KEY = 'hc-admin-platform';
const signal = createSignal();
const empty: PlatformState = { disconnected: [], tested: {} };
const read = (): PlatformState => ({ ...empty, ...loadJson<Partial<PlatformState>>('session', KEY, {}) });
function update(change: (s: PlatformState) => PlatformState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

/** "Today 9:41" */
export const nowLabel = () => {
  const d = new Date();
  return `Today ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The providers as they stand now: status, tone and last test reflect what the admin did this session */
export function useProviders() {
  signal.useChanges();
  const s = read();
  return PROVIDERS.map((p) => {
    const connected = !s.disconnected.includes(p.id);
    return {
      ...p,
      connected,
      status: connected ? p.status : 'Not connected',
      tone: (connected ? p.tone : 'danger') as StatusTone,
      lastTest: s.tested[p.id] ?? p.lastTest,
    };
  });
}
export type ProviderNow = ReturnType<typeof useProviders>[number];

export const disconnectProvider = (id: string) =>
  update((s) => ({ ...s, disconnected: [...new Set([...s.disconnected, id])] }));
export const connectProvider = (id: string) =>
  update((s) => ({ ...s, disconnected: s.disconnected.filter((d) => d !== id), tested: { ...s.tested, [id]: nowLabel() } }));
export const testProvider = (id: string) => update((s) => ({ ...s, tested: { ...s.tested, [id]: nowLabel() } }));
