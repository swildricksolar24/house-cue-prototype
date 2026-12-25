import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  BREACH_TARGETS,
  CHAT_TARGETS,
  EMAIL_TARGETS,
  PRIORITY_TONE,
  QUEUES,
  RESOLUTION_TARGETS,
  rulesOf,
  saveRules,
  useStaffState,
  type Priority,
  type Queue,
  type Rule,
} from './_staff-data';
import './AD32-routing-rules-and-sla-targets.css';

/** This week's breaches per channel (Operations overview: "Chat SLA breaches 7% (target 5%)") */
const CHANNELS = [
  { label: 'Chat SLA breaches', breached: 31, total: 442, unit: 'chats' },
  { label: 'Email SLA breaches', breached: 9, total: 301, unit: 'emails' },
];
const pct = (n: number, d: number) => Math.round((n / d) * 100);

type Editing = { rule: Rule; isNew: boolean };
const NEW_RULE: Rule = { id: '', type: '', queue: '' as Queue, priority: '' as Priority, chat: '', email: '', resolution: '' };
const FIELDS: { key: keyof Omit<Rule, 'id' | 'type'>; label: string }[] = [
  { key: 'queue', label: 'Queue' },
  { key: 'priority', label: 'Priority' },
  { key: 'chat', label: 'First reply · chat' },
  { key: 'email', label: 'First reply · email' },
  { key: 'resolution', label: 'Resolution' },
];
const summary = (r: Rule) => `${r.queue} · ${r.priority} · chat ${r.chat} · email ${r.email} · ${r.resolution}`;

/** What the draft changes against the saved rules, one line each */
function diff(saved: Rule[], draft: Rule[], savedTarget: string, draftTarget: string): [string, string][] {
  const out: [string, string][] = [];
  draft.forEach((r) => {
    const s = saved.find((x) => x.id === r.id);
    if (!s) out.push([`New rule · ${r.type}`, summary(r)]);
    else FIELDS.forEach((f) => s[f.key] !== r[f.key] && out.push([`${r.type} · ${f.label}`, `${s[f.key]} → ${r[f.key]}`]));
  });
  if (savedTarget !== draftTarget) out.push(['Breach alert target', `${savedTarget} → ${draftTarget}`]);
  return out;
}

/**
 * AD32 Routing rules and SLA targets — Figma web 215:5229 (J4 Admin, AW2). Nav: Platform, as Figma highlights. Which
 * queue and priority each ticket type goes to, and its first reply and resolution targets per channel. Opened from
 * Operations overview's "Chat SLA breaches 7% (target 5%)" alert (?from=overview) and from Queue, metro and language
 * assignment (?from=assignment, the breadcrumb Figma draws).
 * Review change (redesign for the ~726px content column): Figma's six columns become four: the queue is a muted line
 * under the ticket type, and "First reply · chat" and "First reply · email" are one First reply column (chat, then
 * email on a muted line).
 * Review change: three tiles above the table carry Operations overview's numbers: Chat SLA breaches 7% (31 of 442
 * chats this week, red while above the target), Email SLA breaches 3% (9 of 301), and the breach alert target (5%).
 * A "Breach alert target" select under the table changes it (Figma: none; Operations overview's alert names it).
 * Review change (actions, Figma draws the buttons only): a ticket type opens an editor under its row (queue, priority,
 * the three targets); Apply marks the row Edited. Add rule opens a blank rule (ticket type and every field; Admin Demo
 * on the helper menu fills it) at the end of the table. Save (header) needs a change: it opens a confirmation listing
 * every change with a required reason; saving keeps the rules for the visit, shows a success banner and logs one entry
 * to the System audit log. Discard drops the unsaved changes.
 * Review change: the footnote's "AD01" is the page name, Operations overview, as a link (?from=routing); a second
 * line links Queue, metro and language assignment (?from=routing), where staff are matched to queues.
 */
export default function RoutingRulesAndSlaTargets(_: ScreenProps) {
  const state = useStaffState();
  const saved = rulesOf(state);
  const [draft, setDraft] = useState<Rule[]>(saved);
  const [target, setTarget] = useState(state.breachTarget);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const changes = diff(saved, draft, state.breachTarget, target);
  const edited = (r: Rule) => {
    const s = saved.find((x) => x.id === r.id);
    return !s || FIELDS.some((f) => s[f.key] !== r[f.key]);
  };
  // The tiles show the saved target; the select's draft only counts once saved
  const targetNum = parseInt(state.breachTarget, 10);

  useDemoActions([
    {
      label: 'Admin Demo',
      onClick: () => {
        if (confirm !== null) {
          setConfirm('Chat breaches are 7% against a 5% target; most are account recovery chats waiting past 10 minutes.');
        } else if (editing?.isNew) {
          setEditing({ ...editing, rule: { ...editing.rule, type: 'Warranty claim', queue: 'Disputes', priority: 'P2', chat: '5 min', email: '4 h', resolution: '2 business days' } });
        } else if (editing) {
          const r = editing.rule;
          setEditing({ ...editing, rule: { ...r, chat: r.chat === '5 min' ? '2 min' : '5 min' } });
        } else {
          setEditing({ rule: draft.find((r) => r.id === 'recovery')!, isNew: false });
        }
      },
    },
  ]);

  const apply = (e: Editing) => {
    const rule = e.isNew ? { ...e.rule, id: `rule-${draft.length + 1}`, type: e.rule.type.trim() } : e.rule;
    setDraft(e.isNew ? [...draft, rule] : draft.map((r) => (r.id === rule.id ? rule : r)));
    setEditing(null);
  };

  const save = () => {
    if (!confirm?.trim()) return;
    saveRules(draft, target, changes, confirm.trim());
    setNote(`Routing rules and SLA targets saved: ${changes.length === 1 ? '1 change' : `${changes.length} changes`}. New tickets route with them from now on; logged with your reason.`);
    setConfirm(null);
  };

  const discard = () => {
    setDraft(saved);
    setTarget(state.breachTarget);
    setEditing(null);
    setConfirm(null);
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Routing rules and SLA targets')}
      title="Routing rules and SLA targets"
      subtitle="Ticket type → queue, priority and targets per channel"
      actions={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setNote(null);
              setEditing({ rule: NEW_RULE, isNew: true });
            }}
            disabled={editing?.isNew}
          >
            Add rule
          </Button>
          <Button
            disabled={!changes.length || confirm !== null}
            onClick={() => {
              setNote(null);
              setEditing(null);
              setConfirm('');
            }}
          >
            Save
          </Button>
        </>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=routing')}>View in the System audit log</Link>
        </Banner>
      )}

      {confirm !== null && (
        <Card gap={3} className="hc-ad32-confirm">
          <h2 className="hc-large-bold">Save {changes.length === 1 ? '1 change' : `${changes.length} changes`}</h2>
          <ul className="hc-ad32-changes">
            {changes.map(([what, how]) => (
              <li key={what}>
                <span className="hc-medium-semibold">{what}</span>
                <span className="hc-medium hc-muted">{how}</span>
              </li>
            ))}
          </ul>
          <Input label="Reason" required type="multiline" placeholder="Why the rules change" value={confirm} onValueChange={setConfirm} />
          <p className="hc-small hc-muted">Applies to new tickets. Logged to the System audit log with your reason.</p>
          <div className="hc-support-actions hc-ad32-end">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Keep editing
            </Button>
            <Button disabled={!confirm.trim()} onClick={save}>
              Save changes
            </Button>
          </div>
        </Card>
      )}

      <div className="hc-support__grid3">
        {CHANNELS.map((c) => {
          const p = pct(c.breached, c.total);
          return (
            <StatTile
              key={c.label}
              className={p > targetNum ? 'hc-support__tile-alert' : undefined}
              label={c.label}
              value={`${p}%`}
              meta={`Target ${state.breachTarget} · ${c.breached} of ${c.total} ${c.unit} this week`}
            />
          );
        })}
        <StatTile label="Breach alert target" value={state.breachTarget} meta="Per channel · alerts on Operations overview" />
      </div>

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad32-table">
          <thead>
            <tr>
              <th scope="col">Ticket type</th>
              <th scope="col">Priority</th>
              <th scope="col">First reply</th>
              <th scope="col">Resolution</th>
            </tr>
          </thead>
          <tbody>
            {draft.map((r) => {
              const open = editing && !editing.isNew && editing.rule.id === r.id;
              return (
                <Fragment key={r.id}>
                  <tr className={open ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={!!open}
                        aria-controls={`hc-ad32-${r.id}`}
                        onClick={() => {
                          setNote(null);
                          setConfirm(null);
                          setEditing(open ? null : { rule: r, isNew: false });
                        }}
                      >
                        <span className="hc-ad32-type">
                          {r.type}
                          {edited(r) && <StatusPill label={saved.some((s) => s.id === r.id) ? 'Edited' : 'New'} tone="info" />}
                        </span>
                        <span className="hc-small hc-muted">Queue: {r.queue}</span>
                      </button>
                    </th>
                    <td>
                      <StatusPill label={r.priority} tone={PRIORITY_TONE[r.priority]} />
                    </td>
                    <td>
                      <span className="hc-admin-cell">
                        <span>Chat {r.chat}</span>
                        <span className="hc-small hc-muted">Email {r.email}</span>
                      </span>
                    </td>
                    <td>{r.resolution}</td>
                  </tr>
                  {open && editing && (
                    <tr className="is-current hc-ad32-editrow" id={`hc-ad32-${r.id}`}>
                      <td colSpan={4}>
                        <RuleEditor editing={editing} onChange={setEditing} onCancel={() => setEditing(null)} onApply={() => apply(editing)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {editing?.isNew && (
              <tr className="is-current hc-ad32-editrow">
                <td colSpan={4}>
                  <RuleEditor editing={editing} onChange={setEditing} onCancel={() => setEditing(null)} onApply={() => apply(editing)} />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="hc-ad32-foot">
        <div className="hc-ad32-target">
          <Select
            label="Breach alert target"
            options={BREACH_TARGETS.map((t) => ({ value: t, label: `${t} of tickets per channel` }))}
            value={target}
            onValueChange={setTarget}
            helper={target !== state.breachTarget ? `Now ${state.breachTarget} · not saved yet` : undefined}
          />
        </div>
        {changes.length > 0 && confirm === null && (
          <div className="hc-ad32-unsaved">
            <p className="hc-small hc-muted">{changes.length === 1 ? '1 unsaved change' : `${changes.length} unsaved changes`}</p>
            <Button variant="secondary" size="small" onClick={discard}>
              Discard
            </Button>
          </div>
        )}
      </div>

      <div className="hc-ad32-notes">
        <p className="hc-small hc-muted">
          Spanish tickets route to Spanish-speaking staff first, then to translation (assumption). Breaches above target show red on{' '}
          <Link to={adminPath('AD01', '?from=routing')}>Operations overview</Link>.
        </p>
        <p className="hc-small hc-muted">
          Staff get a queue’s tickets when their queues, metros and languages match:{' '}
          <Link to={adminPath('AD31', '?from=routing')}>Queue, metro and language assignment</Link>.
        </p>
      </div>
    </AdminPage>
  );
}

function RuleEditor({
  editing,
  onChange,
  onCancel,
  onApply,
}: {
  editing: Editing;
  onChange: (e: Editing) => void;
  onCancel: () => void;
  onApply: () => void;
}) {
  const r = editing.rule;
  const set = (patch: Partial<Rule>) => onChange({ ...editing, rule: { ...r, ...patch } });
  const opts = (xs: readonly string[]) => xs.map((x) => ({ value: x, label: x }));
  const ready = !!r.type.trim() && FIELDS.every((f) => !!r[f.key]);
  return (
    <div className="hc-ad32-editor">
      <h3 className="hc-large-bold">{editing.isNew ? 'New rule' : r.type}</h3>
      {editing.isNew && <Input label="Ticket type" required placeholder="e.g. Warranty claim" value={r.type} onValueChange={(type) => set({ type })} />}
      <div className="hc-support__grid3">
        <Select label="Queue" required placeholder="Choose" options={opts(QUEUES)} value={r.queue} onValueChange={(v) => set({ queue: v as Queue })} />
        <Select label="Priority" required placeholder="Choose" options={opts(['P1', 'P2', 'P3'])} value={r.priority} onValueChange={(v) => set({ priority: v as Priority })} />
        <Select label="Resolution" required placeholder="Choose" options={opts(RESOLUTION_TARGETS)} value={r.resolution} onValueChange={(resolution) => set({ resolution })} />
        <Select label="First reply · chat" required placeholder="Choose" options={opts(CHAT_TARGETS)} value={r.chat} onValueChange={(chat) => set({ chat })} />
        <Select label="First reply · email" required placeholder="Choose" options={opts(EMAIL_TARGETS)} value={r.email} onValueChange={(email) => set({ email })} />
      </div>
      <div className="hc-ad32-editor__bar">
        <p className="hc-small hc-muted">Apply, then Save at the top to make it live.</p>
        <div className="hc-support-actions">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!ready} onClick={onApply}>
            {editing.isNew ? 'Add rule' : 'Apply'}
          </Button>
        </div>
      </div>
    </div>
  );
}
