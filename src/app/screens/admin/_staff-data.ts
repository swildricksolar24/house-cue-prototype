import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { adminPath } from './_admin';
import { logAuditEntry } from './_audit-data';

/**
 * Staff, their roles, permissions and assignments, and the support routing rules, for the admin console's settings
 * pages: AD03 Staff roles and permissions, AD31 Queue, metro and language assignment and AD32 Routing rules and SLA
 * targets. Same world as the rest of the console:
 * - Dana Ortiz is the super-admin (you); L. Nguyen the second super-admin (AD38); Priya N. the admin who signs the
 *   audit log's overrides (AD16); Ray Molina the senior agent, Priya Shah trust and safety, Ana Ruiz the Tucson agent
 *   and Kim Lee the deactivated agent (_people-data.ts); K. Ruiz, M. Alvarez and J. Chen the agents on the support
 *   metrics team table (support/SS16), here with first names. Omar Haddad (finance) is invented.
 * - Figma's five rows (Staff 1–5: senior agent, agent, finance, trust and safety, admin) come first, as drawn.
 * Changes this visit live in session storage (`hc-admin-staff`) so AD03, AD31 and AD32 agree, and each one is logged
 * to the System audit log (AD16) with kind 'roles'.
 */

export type RoleId = 'agent' | 'senior' | 'trust' | 'finance' | 'admin' | 'super';
export const ROLES: { id: RoleId; label: string; short: string; limit: string }[] = [
  { id: 'agent', label: 'Agent', short: 'Agent', limit: 'Request only' },
  { id: 'senior', label: 'Senior agent', short: 'Senior', limit: '$250' },
  { id: 'trust', label: 'Trust and safety', short: 'T&S', limit: '—' },
  { id: 'finance', label: 'Finance', short: 'Finance', limit: '$2,000' },
  { id: 'admin', label: 'Admin', short: 'Admin', limit: 'Above finance limit' },
  { id: 'super', label: 'Super-admin', short: 'Super-admin', limit: 'No limit' },
];
export const roleById = (id: RoleId) => ROLES.find((r) => r.id === id)!;
/** The refund limits a super-admin can set */
export const LIMITS = ['Request only', '—', '$100', '$250', '$500', '$2,000', 'Above finance limit', 'No limit'];

export const QUEUES = ['General', 'Refunds', 'Disputes', 'Emergencies', 'Recovery', 'Money', 'Fraud', 'Abuse'] as const;
export type Queue = (typeof QUEUES)[number];
export type StaffMetro = 'Phoenix' | 'Tucson';
export type Lang = 'EN' | 'ES';
export const LANG_NAME: Record<Lang, string> = { EN: 'English', ES: 'Spanish' };

export type StaffStatus = 'active' | 'invited' | 'deactivated';
export const STAFF_STATUS: Record<StaffStatus, { label: string; tone: StatusTone }> = {
  active: { label: 'Active', tone: 'success' },
  invited: { label: 'Invited', tone: 'info' },
  deactivated: { label: 'Deactivated', tone: 'neutral' },
};

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  limit: string;
  queues: Queue[];
  metros: StaffMetro[];
  langs: Lang[];
  twoFactor: 'Enrolled' | 'Reset · re-enrol at next sign-in' | 'Invite sent';
  status: StaffStatus;
  /** A line under the name (e.g. why someone is deactivated) */
  note?: string;
  you?: boolean;
};

const BOTH: StaffMetro[] = ['Phoenix', 'Tucson'];

const BASE: Staff[] = [
  /* Figma's rows Staff 1–5 */
  { id: 'ray-molina', name: 'Ray Molina', email: 'ray.molina@housecue.example', role: 'senior', limit: '$250', queues: ['Refunds', 'Disputes'], metros: BOTH, langs: ['EN', 'ES'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'jin-chen', name: 'Jin Chen', email: 'jin.chen@housecue.example', role: 'agent', limit: 'Request only', queues: ['General'], metros: ['Phoenix'], langs: ['EN'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'omar-haddad', name: 'Omar Haddad', email: 'omar.haddad@housecue.example', role: 'finance', limit: '$2,000', queues: ['Money'], metros: BOTH, langs: ['EN'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'priya-shah', name: 'Priya Shah', email: 'priya.shah@housecue.example', role: 'trust', limit: '—', queues: ['Fraud', 'Abuse'], metros: BOTH, langs: ['EN'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'priya-n', name: 'Priya N.', email: 'priya.n@housecue.example', role: 'admin', limit: 'Above finance limit', queues: [], metros: BOTH, langs: ['EN'], twoFactor: 'Enrolled', status: 'active' },
  /* Then everyone else on the console */
  { id: 'dana-ortiz', name: 'Dana Ortiz', email: 'owner@housecue.example', role: 'super', limit: 'No limit', queues: [], metros: BOTH, langs: ['EN'], twoFactor: 'Enrolled', status: 'active', you: true },
  { id: 'l-nguyen', name: 'L. Nguyen', email: 'l.nguyen@housecue.example', role: 'super', limit: 'No limit', queues: [], metros: BOTH, langs: ['EN'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'marco-alvarez', name: 'Marco Alvarez', email: 'marco.alvarez@housecue.example', role: 'senior', limit: '$250', queues: ['Emergencies', 'Recovery'], metros: ['Phoenix'], langs: ['EN', 'ES'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'ana-ruiz', name: 'Ana Ruiz', email: 'ana.ruiz@housecue.example', role: 'agent', limit: 'Request only', queues: ['General', 'Refunds'], metros: ['Tucson'], langs: ['EN', 'ES'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'kate-ruiz', name: 'Kate Ruiz', email: 'kate.ruiz@housecue.example', role: 'agent', limit: 'Request only', queues: ['General', 'Emergencies'], metros: ['Phoenix'], langs: ['EN'], twoFactor: 'Enrolled', status: 'active' },
  { id: 'kim-lee', name: 'Kim Lee', email: 'kim.lee@housecue.example', role: 'agent', limit: 'Request only', queues: [], metros: ['Tucson'], langs: ['EN'], twoFactor: 'Enrolled', status: 'deactivated', note: 'Contract ended Oct 31' },
];

/* ---------------- Permissions matrix ---------------- */

export type PermissionId = 'refunds' | 'view-as' | 'propose' | 'confirm' | 'appeal';
/** The roles the matrix shows (Figma: Agent, Senior, T&S, Finance, Admin; a super-admin can do everything) */
export const MATRIX_ROLES: RoleId[] = ['agent', 'senior', 'trust', 'finance', 'admin'];
export const PERMISSIONS: { id: PermissionId; label: string; options: string[]; values: Record<string, string> }[] = [
  { id: 'refunds', label: 'Approve refunds', options: ['—', 'Request only', '≤ $250', '≤ limit', 'Above'], values: { agent: '—', senior: '≤ $250', trust: '—', finance: '≤ limit', admin: 'Above' } },
  { id: 'view-as', label: 'View as user', options: ['—', 'Yes'], values: { agent: '—', senior: 'Yes', trust: 'Yes', finance: 'Yes', admin: 'Yes' } },
  { id: 'propose', label: 'Propose suspension', options: ['—', 'Yes'], values: { agent: '—', senior: '—', trust: 'Yes', finance: '—', admin: '—' } },
  { id: 'confirm', label: 'Confirm suspension', options: ['—', 'Yes'], values: { agent: '—', senior: '—', trust: '—', finance: '—', admin: 'Yes' } },
  { id: 'appeal', label: 'Final appeal ruling', options: ['—', 'Recommends', 'Yes'], values: { agent: '—', senior: 'Recommends', trust: '—', finance: '—', admin: 'Yes' } },
];

/* ---------------- Routing rules and SLA targets (AD32) ---------------- */

export type Priority = 'P1' | 'P2' | 'P3';
export const PRIORITY_TONE: Record<Priority, StatusTone> = { P1: 'danger', P2: 'warning', P3: 'neutral' };
export type Rule = { id: string; type: string; queue: Queue; priority: Priority; chat: string; email: string; resolution: string };
export const RULES: Rule[] = [
  { id: 'emergency', type: 'Emergency help', queue: 'Emergencies', priority: 'P1', chat: '1 min', email: '—', resolution: '1 h' },
  { id: 'refund', type: 'Refund', queue: 'Refunds', priority: 'P2', chat: '5 min', email: '4 h', resolution: '1 business day' },
  { id: 'dispute', type: 'Dispute question', queue: 'Disputes', priority: 'P2', chat: '5 min', email: '4 h', resolution: '2 business days' },
  { id: 'recovery', type: 'Account recovery', queue: 'Recovery', priority: 'P2', chat: '10 min', email: '4 h', resolution: '1 business day' },
  { id: 'general', type: 'General', queue: 'General', priority: 'P3', chat: '10 min', email: '8 h', resolution: '2 business days' },
];
export const CHAT_TARGETS = ['1 min', '2 min', '5 min', '10 min', '15 min', '30 min'];
export const EMAIL_TARGETS = ['—', '1 h', '2 h', '4 h', '8 h', '24 h'];
export const RESOLUTION_TARGETS = ['1 h', '4 h', '1 business day', '2 business days', '3 business days'];
/** The breach rate above which Operations overview (AD01) raises an alert ("Chat SLA breaches 7% (target 5%)") */
export const BREACH_TARGETS = ['3%', '5%', '10%'];

/* ---------------- Store ---------------- */

type StaffState = {
  /** Changes per staff member this visit */
  staff: Record<string, Partial<Staff>>;
  /** Staff added this visit, newest last */
  added: Staff[];
  /** Matrix cells changed this visit: permission → role → value */
  perms: Partial<Record<PermissionId, Record<string, string>>>;
  /** Routing rules as saved this visit (all of them), or null for the starting set */
  rules: Rule[] | null;
  breachTarget: string;
};
const KEY = 'hc-admin-staff';
const signal = createSignal();
const empty: StaffState = { staff: {}, added: [], perms: {}, rules: null, breachTarget: '5%' };
const read = (): StaffState => ({ ...empty, ...loadJson<Partial<StaffState>>('session', KEY, {}) });
function update(change: (s: StaffState) => StaffState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

export function useStaffState() {
  signal.useChanges();
  return read();
}

/** Everyone, with this visit's changes: Figma's rows, the rest, then staff added this visit */
export function useStaff(): Staff[] {
  const s = useStaffState();
  return [...BASE.map((p) => ({ ...p, ...s.staff[p.id] })), ...s.added.map((p) => ({ ...p, ...s.staff[p.id] }))];
}

export function permissionValue(s: StaffState, id: PermissionId, role: RoleId) {
  return s.perms[id]?.[role] ?? PERMISSIONS.find((p) => p.id === id)!.values[role];
}

export const rulesOf = (s: StaffState) => s.rules ?? RULES;

const rolesLink = (id?: string) => ({
  label: 'Open Staff roles and permissions',
  to: adminPath('AD03', `?from=system-audit${id ? `&staff=${id}` : ''}`),
});
const describe = (p: Pick<Staff, 'role' | 'limit'>) => `${roleById(p.role).label} · refund limit ${p.limit}`;

/** Change someone's role or refund limit (AD03), logged with the reason */
export function changeRole(person: Staff, role: RoleId, limit: string, reason: string) {
  update((s) => ({ ...s, staff: { ...s.staff, [person.id]: { ...s.staff[person.id], role, limit } } }));
  logAuditEntry({
    action: role !== person.role ? 'Changed role' : 'Changed refund limit',
    object: person.name,
    reason,
    kinds: ['roles'],
    details: [
      ['Before', describe(person)],
      ['After', describe({ role, limit })],
    ],
    links: [rolesLink(person.id)],
  });
}

/** Reset someone's two-factor (AD03): they enrol again at their next sign-in */
export function resetTwoFactor(person: Staff, reason: string) {
  update((s) => ({ ...s, staff: { ...s.staff, [person.id]: { ...s.staff[person.id], twoFactor: 'Reset · re-enrol at next sign-in' } } }));
  logAuditEntry({
    action: 'Reset two-factor',
    object: person.name,
    reason,
    kinds: ['roles'],
    details: [['Account', `${person.name} · ${roleById(person.role).label}`], ['Next sign-in', 'Enrols a new authenticator']],
    links: [rolesLink(person.id)],
  });
}

/** Create a staff account and send the invite (AD03 Add staff) */
export function addStaff(p: { name: string; email: string; role: RoleId; limit: string }) {
  const id = `staff-${read().added.length + 1}`;
  const person: Staff = { ...p, id, queues: [], metros: BOTH, langs: ['EN'], twoFactor: 'Invite sent', status: 'invited' };
  update((s) => ({ ...s, added: [...s.added, person] }));
  logAuditEntry({
    action: 'Created staff',
    object: p.name,
    reason: 'New staff account, invite sent',
    kinds: ['roles'],
    details: [
      ['Work email', p.email],
      ['Role', describe(p)],
    ],
    links: [rolesLink(id)],
  });
  return person;
}

/** Change what one matrix row allows (AD03), logged with the reason */
export function changePermission(id: PermissionId, before: Record<string, string>, after: Record<string, string>, reason: string) {
  const p = PERMISSIONS.find((x) => x.id === id)!;
  const changed = MATRIX_ROLES.filter((r) => before[r] !== after[r]);
  update((s) => ({ ...s, perms: { ...s.perms, [id]: { ...s.perms[id], ...after } } }));
  logAuditEntry({
    action: 'Changed permission',
    object: p.label,
    reason,
    kinds: ['roles'],
    details: changed.map((r) => [roleById(r).label, `${before[r]} → ${after[r]}`] as [string, string]),
    links: [rolesLink()],
  });
}

const list = (xs: string[]) => (xs.length ? xs.join(', ') : 'none');

/** Save someone's queues, metros and languages (AD31) */
export function saveAssignment(person: Staff, a: Pick<Staff, 'queues' | 'metros' | 'langs'>) {
  update((s) => ({ ...s, staff: { ...s.staff, [person.id]: { ...s.staff[person.id], ...a } } }));
  const row = (label: string, b: string[], c: string[]): [string, string] => [label, b.join() === c.join() ? list(c) : `${list(b)} → ${list(c)}`];
  logAuditEntry({
    action: 'Changed assignment',
    object: person.name,
    reason: 'Queue, metro and language assignment',
    kinds: ['roles'],
    details: [row('Queues', person.queues, a.queues), row('Metros', person.metros, a.metros), row('Languages', person.langs, a.langs)],
    links: [{ label: 'Open Queue, metro and language assignment', to: adminPath('AD31', `?staff=${person.id}&from=system-audit`) }],
  });
}

/** Save the routing rules and breach target (AD32) with one audit entry listing what changed */
export function saveRules(rules: Rule[], breachTarget: string, changes: [string, string][], reason: string) {
  update((s) => ({ ...s, rules, breachTarget }));
  logAuditEntry({
    action: 'Changed routing rules and SLA targets',
    object: changes.length === 1 ? changes[0][0] : `${changes.length} changes`,
    reason,
    kinds: [],
    details: changes,
    links: [{ label: 'Open Routing rules and SLA targets', to: adminPath('AD32', '?from=system-audit') }],
  });
}

/** Text helpers for the tables */
export const queuesText = (p: Staff) => (p.queues.length ? p.queues.join(', ') : '—');
export const langsText = (p: Staff) => p.langs.join(', ');
export const metrosText = (p: Staff) => (p.metros.length === 2 ? 'All metros' : p.metros.join(', '));
