import { notify, OWNER, partyName, ensureQuoteConvo } from '../../messages/store';
import { listJoin, plural } from '../../format';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { FormDialog } from '../../shells/EditDialog';
import { setProjectState, type Project } from './_project-data';
import { getProjectEdit, saveProjectEdit } from './_project-edits';
import { partyFor } from './_project-parts';
import { withLog } from './_project-state';
import { DueChips } from './_task-fields';
import { dayLabel, WEEKDAYS_SHORT } from './_tasks';

/**
 * Review change (changing a request that's out): what a change to a quote request does. Every vendor who was asked, or has
 * quoted, is told what changed: a line in their conversation about it (Messages), which is in the pro's notifications too
 * (V23). Once it's a project, its vendor is told about a new deadline. Used by Edit Request (_request-quotes.tsx) and by
 * the Deadline at the top of a quote and a project.
 */

/** "Fri, Nov 28" */
export const shortDay = (iso: string) => `${WEEKDAYS_SHORT[new Date(`${iso}T12:00`).getDay()]}, ${dayLabel(iso)}`;
export const deadlineLine = (needBy: string) => (needBy ? `Finish by ${shortDay(needBy)}.` : 'No finish date now.');

/** The vendors to tell: everyone asked while it's a quote (not ones you declined), then the one you chose */
export function vendorsToTell(p: Project): { name: string; trade: string; quoted: boolean }[] {
  if (p.closed) return [];
  if (p.isQuote) return p.phase < 1 ? [] : p.quotes.filter((q) => q.status === 'in' || q.status === 'waiting').map((q) => ({ name: q.pro, trade: q.trade, quoted: q.status === 'in' }));
  return p.pro && !p.outside ? [{ name: p.pro.name, trade: p.pro.trade, quoted: false }] : [];
}

/** Tells them; returns who was told. `lines`: what changed, a short sentence each */
export function tellVendors(p: Project, lines: string[]): string[] {
  const vendors = lines.length ? vendorsToTell(p) : [];
  for (const v of vendors) {
    const { chatId, convoId } = ensureQuoteConvo(partyFor(v.name, v.trade), p.quoteRef ?? p.ref, p.title, [], p.isQuote ? undefined : { project: p.ref });
    notify(chatId, convoId, [`${partyName(OWNER)} updated ${p.isQuote ? 'this request' : 'this project'}.`, ...lines, v.quoted && 'Please check the quote still stands.'].filter(Boolean).join(' '));
  }
  return vendors.map((v) => v.name);
}
/** Reminds vendors who haven't quoted; once a visit each. Returns what to say */
export function nudgeVendors(p: Project, names: string[]): string {
  for (const q of p.quotes.filter((x) => x.status === 'waiting' && names.includes(x.pro))) {
    const { chatId, convoId } = ensureQuoteConvo(partyFor(q.pro, q.trade), p.quoteRef ?? p.ref, p.title, []);
    notify(chatId, convoId, `Reminder: ${partyName(OWNER)} is waiting for your quote.${p.quotesDue ? ` It’s due ${p.quotesDue}.` : ''}`);
  }
  setProjectState(p.id, (s) => ({ ...s, nudged: [...new Set([...(s.nudged ?? []), ...names])] }));
  return `Nudged ${names.length > 2 ? plural(names.length, 'pro') : listJoin(names)}.`;
}
/** "5 vendors were told." / "Bluequail Air was told." */
export const toldText = (told: string[]) => (!told.length ? '' : told.length === 1 ? `${told[0]} was told.` : `${plural(told.length, 'vendor')} were told.`);

/** Changes the deadline: the same date on the quote and the project it becomes. Returns what to say */
export function saveDeadline(p: Project, needBy: string): string {
  if (needBy === (p.needBy ?? '')) return '';
  if (getOwnerJob(p.id)) updateOwnerJob(p.id, { needBy });
  saveProjectEdit(p.id, { ...getProjectEdit(p.id), needBy });
  const told = tellVendors(p, [deadlineLine(needBy)]);
  if (p.isQuote) setProjectState(p.id, (s) => withLog(s, needBy ? `You set the deadline to ${shortDay(needBy)}` : 'You took the deadline off', toldText(told) || undefined));
  return [needBy ? `Deadline set to ${shortDay(needBy)}.` : 'Deadline removed.', toldText(told)].filter(Boolean).join(' ');
}

/** The Deadline at the top of a quote or project, changed on its own */
export function DeadlineDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  const tell = vendorsToTell(p);
  return (
    <FormDialog
      title={p.needBy ? 'Change the Deadline' : 'Add a Deadline'}
      description={[p.isQuote && 'It carries over to the project once you choose a vendor.', tell.length > 0 && `${tell.length > 2 ? plural(tell.length, 'vendor') : listJoin(tell.map((v) => v.name))} will be told.`].filter(Boolean).join(' ') || undefined}
      fields={[{ key: 'needBy', label: 'Want Project Completed By', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Want Project Completed By" /> } }]}
      values={{ needBy: p.needBy ?? '' }}
      submitLabel="Save"
      onSave={(v) => onDone(saveDeadline(p, v.needBy ?? ''))}
      onCancel={onCancel}
    />
  );
}
