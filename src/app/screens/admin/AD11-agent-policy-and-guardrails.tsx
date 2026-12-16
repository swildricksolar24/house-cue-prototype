import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { killSwitchSummary, useKillSwitch } from './_agent-data';
import { SCORE_V1, scoreVisibilityLabel, useConfigState } from './_config-data';
import './AD11-agent-policy-and-guardrails.css';

type Section = 'spending' | 'negotiation' | 'outreach' | 'disclosure' | 'safety' | 'ranking';

type Field = {
  id: string;
  section: Section;
  label: string;
  kind: 'text' | 'multiline' | 'switch' | 'select';
  /** Version 7's value; switches are 'On' or 'Off' */
  value: string;
  options?: string[];
  /** Selects Figma draws without a label (the option says what it is) */
  hideLabel?: boolean;
};

const FIELDS: Field[] = [
  { id: 'cap', section: 'spending', label: 'Default spend cap', kind: 'text', value: '$0 (homeowners set their own on C07)' },
  { id: 'negotiate', section: 'negotiation', label: 'Allow price negotiation (homeowner default: On)', kind: 'switch', value: 'On' },
  { id: 'trigger', section: 'negotiation', label: 'Negotiation trigger', kind: 'text', value: '>20% above the median of the other quotes' },
  {
    id: 'cancel',
    section: 'spending',
    label: 'Vendor cancels a booked job',
    kind: 'select',
    hideLabel: true,
    value: 'Vendor cancels a booked job: default “Ask me first”',
    options: [
      'Vendor cancels a booked job: default “Ask me first”',
      'Vendor cancels a booked job: default “Find another pro”',
      'Vendor cancels a booked job: default “Cancel and refund”',
    ],
  },
  { id: 'hours', section: 'outreach', label: 'Contact hours (vendor local time)', kind: 'text', value: '7:00 AM – 8:00 PM' },
  { id: 'target', section: 'outreach', label: 'Quote target (default)', kind: 'text', value: '5 · homeowners choose 3–10' },
  { id: 'fanout', section: 'outreach', label: 'Fan-out', kind: 'text', value: '2× the quote target (10 pros for 5 quotes)' },
  { id: 'widen', section: 'outreach', label: 'Widen to out-of-network', kind: 'text', value: 'At 50% of the quote window if short of target' },
  {
    id: 'cold',
    section: 'outreach',
    label: 'Cold contact',
    kind: 'select',
    hideLabel: true,
    value: 'Cold contact: email only until a vendor replies or joins',
    options: ['Cold contact: email only until a vendor replies or joins', 'Cold contact: email, then text once the vendor opts in'],
  },
  {
    id: 'opening',
    section: 'disclosure',
    label: 'Opening line',
    kind: 'multiline',
    value: 'Hi, I’m HouseCue’s AI assistant, contacting you for a homeowner who needs a quote. Reply STOP and I won’t contact you again.',
  },
  { id: 'licensed', section: 'safety', label: 'Gas, electrical, refrigerant: licensed pros only', kind: 'switch', value: 'On' },
  { id: 'trust', section: 'ranking', label: 'Trust weight by homeowner setting', kind: 'text', value: '0.50 Lowest price · 0.70 Balanced · 0.90 Best quality' },
  { id: 'unverified', section: 'ranking', label: 'Unverified required license', kind: 'text', value: '−0.10 from the trust component' },
];
const fieldById = (id: string) => FIELDS.find((f) => f.id === id)!;

type Change = { field: string; before: string; after: string };
type Version = { version: number; when: string; by: string; reason: string; changes: Change[] };

/** Versions before this visit, newest first (v7 is Figma's: "changed Nov 6 by Admin", reason from the frame) */
const PAST: Version[] = [
  { version: 7, when: 'Nov 6', by: 'Admin', reason: 'Allow price negotiation (Nov 6 decision)', changes: [{ field: 'negotiate', before: 'Off', after: 'On' }] },
  { version: 6, when: 'Oct 22', by: 'R. Admin', reason: 'Beta feedback: homeowners wanted more quotes to compare', changes: [{ field: 'target', before: '4 · homeowners choose 3–10', after: '5 · homeowners choose 3–10' }] },
  { version: 5, when: 'Oct 3', by: 'R. Admin', reason: 'Vendors said 3× outreach felt like spam', changes: [{ field: 'fanout', before: '3× the quote target (12 pros for 4 quotes)', after: '2× the quote target (8 pros for 4 quotes)' }] },
];

/* ---------------- Versions saved on this visit (session) ---------------- */

const KEY = 'hc-admin-policy';
const signal = createSignal();
const readSaved = (): Version[] => loadJson<Version[]>('session', KEY, []);
function usePolicyVersions() {
  signal.useChanges();
  return readSaved();
}
function saveVersion(v: Version) {
  saveJson('session', KEY, [...readSaved(), v]);
  signal.emit();
}

/** Each field's live value: version 7's, then every saved change in order */
function liveValues(saved: Version[]) {
  const values: Record<string, string> = Object.fromEntries(FIELDS.map((f) => [f.id, f.value]));
  saved.forEach((v) => v.changes.forEach((c) => (values[c.field] = c.after)));
  return values;
}

/**
 * AD11 Agent policy and guardrails — Figma web 215:3906 (J4 Admin, AW15/AW16). Nav: AI agent. The breadcrumb parent in
 * Figma is the Agent action audit log (AD10), the screen before it; here it follows ?from= (audit from AD10).
 * Review change (redesign for the ~726px content column): Figma's two columns of cards (Spending, Outreach | AI
 * disclosure wording, Safety, Ranking) are stacked in that order; at half width the long values would be cut off.
 * Figma's "Shadow mode" badge stays beside the Verification mode banner; AD43 and AD42 in its copy are links
 * (?from=policy).
 * Review change: Figma's "Reason for this version (required)" field (in the Safety card, filled with v7's reason) moves
 * into a new "Changes in this version" card that appears above the cards once something is edited: it lists each
 * change (before → after, "Not saved" pill), starts the reason blank (Admin Demo on the helper menu fills one, and a
 * sample contact-hours change when nothing changed) and has Save new version / Discard changes. v7's reason is in
 * Version history.
 * Review change: the two selects Figma draws without labels keep their look (the label is for screen readers). The
 * opening line Figma cuts off with "…" is shown in full in a multiline field.
 * Review change (actions): Save new version (header or card) needs a change and a reason. Saving makes version 8 live
 * for new actions only (the subtitle updates; actions in progress keep version 7), shows a success banner with a link
 * to the Agent action audit log (AD10, ?from=policy), and each changed field says "Changed in version 8". Version
 * history opens a card under the header with every version, its changes and reason; the newest is Live.
 * Review change: new "Customer score" card at the end: the formula, cold-start line and vendor visibility (from AD38 and
 * AD22) and a link to Customer score parameters (AD38, ?from=policy), since Figma calls AD38 a panel on this page.
 * ?section=spending|negotiation|outreach|ranking (the tabs on AD38) scrolls to that card and outlines it.
 * Review change: the Verification mode banner's links read "Beta and rater oversight" and "the Agent skills registry" (Figma: "AD43", "AD42", screen codes). While the agent is halted (AD24), a warning banner says so and links to the kill switch (not in Figma).
 */
export default function AgentPolicyAndGuardrails(_: ScreenProps) {
  const [params] = useSearchParams();
  const section = params.get('section') as Section | null;
  const saved = usePolicyVersions();
  const config = useConfigState();
  const live = liveValues(saved);
  const latest = saved.length ? saved[saved.length - 1] : PAST[0];

  const [draft, setDraft] = useState<Record<string, string>>(live);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [note, setNote] = useState<{ tone: 'success' | 'info'; text: string; audit?: boolean } | null>(null);
  const reasonRef = useRef<HTMLDivElement>(null);

  const changes: Change[] = FIELDS.filter((f) => draft[f.id] !== live[f.id]).map((f) => ({ field: f.id, before: live[f.id], after: draft[f.id] }));

  /** The version each field was last changed in on this visit */
  const changedIn: Record<string, number> = {};
  saved.forEach((v) => v.changes.forEach((c) => (changedIn[c.field] = v.version)));

  // Opened from a tab on AD38: bring that card into view
  useEffect(() => {
    if (section) document.getElementById(`hc-ad11-${section}`)?.scrollIntoView({ block: 'start' });
  }, [section]);

  useDemoActions([
    {
      label: 'Admin Demo',
      onClick: () => {
        if (!changes.length) setDraft({ ...draft, hours: '8:00 AM – 7:00 PM' });
        setReason('Vendor feedback from the October survey: fewer calls and texts before 8 AM.');
        setReasonError(false);
      },
    },
  ]);

  const save = () => {
    if (!changes.length) return;
    if (!reason.trim()) {
      setReasonError(true);
      reasonRef.current?.scrollIntoView({ block: 'center' });
      reasonRef.current?.querySelector('textarea')?.focus();
      return;
    }
    const version = latest.version + 1;
    saveVersion({ version, when: 'Nov 18', by: 'Admin', reason: reason.trim(), changes });
    setReason('');
    setNote({
      tone: 'success',
      text: `Version ${version} saved and live for new agent actions. Actions already in progress keep version ${version - 1}. Logged with your reason and admin ID.`,
      audit: true,
    });
    window.scrollTo({ top: 0 });
  };

  const field = (f: Field): ReactNode => {
    const value = draft[f.id];
    const dirty = value !== live[f.id];
    const helper = dirty ? `Not saved yet · was: ${live[f.id]}` : changedIn[f.id] ? `Changed in version ${changedIn[f.id]} · live for new actions` : undefined;
    const set = (v: string) => setDraft({ ...draft, [f.id]: v });
    if (f.kind === 'switch')
      return (
        <div key={f.id} className="hc-ad11-switch">
          <Switch label={f.label} checked={value === 'On'} onCheckedChange={(on) => set(on ? 'On' : 'Off')} />
          {helper && <p className={`hc-small ${dirty ? 'hc-ad11-dirty' : 'hc-muted'}`}>{helper}</p>}
        </div>
      );
    if (f.kind === 'select')
      return (
        <Select
          key={f.id}
          label={f.label}
          hideLabel={f.hideLabel}
          options={f.options!.map((o) => ({ value: o, label: o }))}
          value={value}
          onValueChange={set}
          helper={helper}
        />
      );
    return <Input key={f.id} label={f.label} type={f.kind === 'multiline' ? 'multiline' : 'text'} value={value} onValueChange={set} helper={helper} />;
  };
  const fields = (s: Section) => FIELDS.filter((f) => f.section === s).map(field);
  const cardClass = (s: Section) => ['hc-ad11-card', section === s && 'hc-ad11-card--target'].filter(Boolean).join(' ');

  const allVersions = [...[...saved].reverse(), ...PAST];
  const score = config.score;
  const killSwitch = useKillSwitch();

  return (
    <AdminPage
      active="ai-agent"
      breadcrumb={useAdminCrumb('Agent policy and guardrails')}
      title="Agent policy and guardrails"
      subtitle={`Version ${latest.version} · applies to new actions only · changed ${latest.when} by ${latest.by}`}
      actions={
        <>
          <Button variant="secondary" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>
            Version history
          </Button>
          <Button disabled={!changes.length} onClick={save}>
            Save new version
          </Button>
        </>
      }
    >
      {note && (
        <Banner tone={note.tone} onClose={() => setNote(null)}>
          {note.text}
          {note.audit && (
            <>
              {' '}
              <Link to={adminPath('AD10', '?from=policy')}>View in the Agent action audit log</Link>
            </>
          )}
        </Banner>
      )}

      {killSwitch.halted && (
        <Banner tone="warning" title={killSwitchSummary(killSwitch).text}>
          Policy changes apply once the halt is released.{' '}
          <Link to={adminPath('AD24', '?from=policy')}>Agent kill switch</Link>
        </Banner>
      )}

      <div className="hc-ad11-mode">
        <Banner tone="info" title="Verification mode: Shadow" className="hc-ad11-mode__banner">
          The agent’s pass/fail is recorded but doesn’t gate release until beta exit. Change it on <Link to={adminPath('AD43', '?from=policy')}>Beta and rater oversight</Link>;
          per-plan skill switches are on <Link to={adminPath('AD42', '?from=policy')}>the Agent skills registry</Link>.
        </Banner>
        <StatusPill label="Shadow mode · a person checks this" tone="warning" />
      </div>

      {showHistory && (
        <Card gap={2}>
          <div className="hc-ad11-head">
            <h2 className="hc-large-bold">Version history</h2>
            <Button size="small" variant="secondary" onClick={() => setShowHistory(false)}>
              Close
            </Button>
          </div>
          <ul className="hc-ad11-versions">
            {allVersions.map((v, i) => (
              <li key={v.version} className="hc-ad11-version">
                <div className="hc-ad11-head">
                  <p className="hc-medium-semibold">
                    Version {v.version} · {v.when} · {v.by}
                  </p>
                  <StatusPill label={i === 0 ? 'Live' : 'Replaced'} tone={i === 0 ? 'success' : 'neutral'} />
                </div>
                {v.changes.map((c) => (
                  <p key={c.field} className="hc-small">
                    {fieldById(c.field).label}: {c.before} → {c.after}
                  </p>
                ))}
                <p className="hc-small hc-muted">Reason: {v.reason}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {changes.length > 0 && (
        <Card gap={2} className="hc-ad11-pending">
          <div className="hc-ad11-head">
            <h2 className="hc-large-bold">Changes in this version</h2>
            <StatusPill label="Not saved" tone="warning" />
          </div>
          <ul className="hc-ad11-changes">
            {changes.map((c) => (
              <li key={c.field} className="hc-small">
                <span className="hc-medium-semibold">{fieldById(c.field).label}:</span> {c.before} → {c.after}
              </li>
            ))}
          </ul>
          <div ref={reasonRef}>
            <Input
              label="Reason for this version (required)"
              type="multiline"
              placeholder="e.g. Allow price negotiation (Nov 6 decision)"
              helper={reasonError ? undefined : `Saved as version ${latest.version + 1}; applies to new actions only.`}
              error={reasonError && !reason.trim() ? 'Add a reason for this version.' : undefined}
              value={reason}
              onValueChange={(v) => {
                setReason(v);
                setReasonError(false);
              }}
            />
          </div>
          <div className="hc-support-actions">
            <Button onClick={save}>Save new version</Button>
            <Button
              variant="secondary"
              onClick={() => {
                setDraft(live);
                setReason('');
                setReasonError(false);
                setNote({ tone: 'info', text: `Discarded your changes. Version ${latest.version} is unchanged.` });
              }}
            >
              Discard changes
            </Button>
          </div>
        </Card>
      )}

      <Card gap={2} id="hc-ad11-spending" className={cardClass('spending')}>
        <h2 className="hc-large-bold">Spending</h2>
        {fields('spending').slice(0, 1)}
        <div id="hc-ad11-negotiation" className={['hc-ad11-group', section === 'negotiation' && 'hc-ad11-group--target'].filter(Boolean).join(' ')}>
          {fields('negotiation')}
          <p className="hc-small hc-muted">Only within the homeowner’s cap and category preferences; the homeowner approves the final price.</p>
        </div>
        {fields('spending').slice(1)}
      </Card>

      <Card gap={2} id="hc-ad11-outreach" className={cardClass('outreach')}>
        <h2 className="hc-large-bold">Outreach</h2>
        {fields('outreach')}
        <p className="hc-small hc-muted">Texts need carrier opt-in; AI voice only after the vendor opts in to calls.</p>
      </Card>

      <Card gap={2} className="hc-ad11-card">
        <h2 className="hc-large-bold">AI disclosure wording</h2>
        {fields('disclosure')}
        <p className="hc-small hc-muted">Counsel to confirm TCPA and AI-voice disclosure wording.</p>
      </Card>

      <Card gap={2} className="hc-ad11-card">
        <h2 className="hc-large-bold">Safety</h2>
        {fields('safety')}
      </Card>

      <Card gap={2} id="hc-ad11-ranking" className={cardClass('ranking')}>
        <h2 className="hc-large-bold">Ranking</h2>
        {fields('ranking')}
      </Card>

      <Card gap={2} className="hc-ad11-card">
        <div className="hc-ad11-head">
          <h2 className="hc-large-bold">Customer score</h2>
          {score && (
            <StatusPill
              label={score.stage === 'pending' ? `v${score.version} waiting for approval` : `v${score.version} scheduled ${score.effective}`}
              tone={score.stage === 'pending' ? 'warning' : 'info'}
            />
          )}
        </div>
        <p className="hc-medium">
          Formula v1 · live since Mar 15 (launch) · cold-start threshold {SCORE_V1.coldStart} rated jobs
        </p>
        {score && (
          <p className="hc-small hc-muted">
            Formula v{score.version}
            {score.stage === 'pending' ? ' is waiting for a second super-admin' : ` takes over on ${score.effective}`} · reason: {score.reason}
          </p>
        )}
        <p className="hc-small hc-muted">Vendor visibility (customer_score_visible): {scoreVisibilityLabel(config)}</p>
        <div className="hc-support-actions">
          <Button variant="secondary" to={adminPath('AD38', '?from=policy')}>
            Customer score parameters
          </Button>
        </div>
      </Card>
    </AdminPage>
  );
}
