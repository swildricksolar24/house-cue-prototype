import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: a Pro business's team settings (V25 Crew management) and the paperwork its field people upload on a
 * job (V12 Job detail). Kept for the tab (sessionStorage). Prototype only.
 *
 * Each team member has a role (Owner, Office, Technician) that sets their permissions to start with; the owner can
 * then turn each one on or off. Technicians upload a quote or invoice from the job (a photo or PDF): a quote up to
 * the business's limit goes straight to the homeowner, above it the office reviews it first.
 */
export type ProPermKey = 'quotes' | 'invoices' | 'schedule' | 'payouts' | 'team' | 'settings';
export type ProPerms = Record<ProPermKey, boolean>;
export type ProRole = 'Owner' | 'Office' | 'Technician';

export const PRO_PERM_ROWS: { key: ProPermKey; title: string; description: string }[] = [
  { key: 'quotes', title: 'Send quotes', description: 'Build or upload quotes on jobs' },
  { key: 'invoices', title: 'Send invoices', description: 'Upload invoices when the work is done' },
  { key: 'schedule', title: 'Manage the schedule', description: 'Offer times and assign jobs' },
  { key: 'payouts', title: 'See payouts', description: 'Earnings, payouts and tax documents' },
  { key: 'team', title: 'Manage the team', description: 'Invite and remove people, set roles' },
  { key: 'settings', title: 'Change business settings', description: 'Profile, services, area and billing' },
];

export const ROLE_PRO_PERMS: Record<ProRole, ProPerms> = {
  Owner: { quotes: true, invoices: true, schedule: true, payouts: true, team: true, settings: true },
  Office: { quotes: true, invoices: true, schedule: true, payouts: false, team: false, settings: false },
  Technician: { quotes: true, invoices: true, schedule: false, payouts: false, team: false, settings: false },
};

const signal = createSignal();
export const useProTeamChanged = () => signal.useChanges();

/** Technicians' quotes go to the homeowner without office review up to this amount (0: the office reviews every one) */
const LIMIT_KEY = 'hc-pro-tech-quote-limit';
export const TECH_QUOTE_LIMITS = [0, 250, 500, 1000];
export const getTechQuoteLimit = () => loadJson<number>('session', LIMIT_KEY, 500);
export function setTechQuoteLimit(n: number) {
  saveJson('session', LIMIT_KEY, n);
  signal.emit();
}

/** A quote or invoice uploaded from the field on a job */
export type FieldDoc = { name: string; amount: number; by: string; on: string; status: 'sent' | 'review' | 'attached' };
export type JobPaperwork = { quote?: FieldDoc; invoice?: FieldDoc };
const DOCS_KEY = 'hc-pro-field-docs';
export const getPaperwork = (job: string): JobPaperwork => loadJson<Record<string, JobPaperwork>>('session', DOCS_KEY, {})[job] ?? {};
export function savePaperwork(job: string, p: JobPaperwork) {
  saveJson('session', DOCS_KEY, { ...loadJson<Record<string, JobPaperwork>>('session', DOCS_KEY, {}), [job]: p });
  signal.emit();
}
