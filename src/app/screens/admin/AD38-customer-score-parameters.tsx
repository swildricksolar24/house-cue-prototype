import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { NumberStepper } from '../../../components/NumberStepper/NumberStepper';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  SCORE_HISTORY,
  SCORE_V1,
  scoreVisibilityLabel,
  scoreVisibleIn,
  updateConfig,
  useConfigState,
  type ScoreHistoryRow,
  type ScoreParamId,
  type ScoreParams,
} from './_config-data';
import './AD38-customer-score-parameters.css';

const PARAM_ROWS: { id: ScoreParamId; label: string; short: string }[] = [
  { id: 'weights', label: 'Weights [P]', short: 'Weights' },
  { id: 'lookback', label: 'Look-back', short: 'Look-back' },
  { id: 'penalties', label: 'Penalties (reliability starts at 100)', short: 'Penalties' },
  { id: 'window', label: 'Review window', short: 'Review window' },
];

/** The AD11 sections Figma draws as tabs above this panel; they open AD11 at that section */
const TABS = [
  { label: 'Spend caps', section: 'spending' },
  { label: 'Outreach rules', section: 'outreach' },
  { label: 'Ranking weights', section: 'ranking' },
  { label: 'Negotiation bounds', section: 'negotiation' },
];

const EFFECTIVE = 'Apr 1, 2027';
const SECOND_ADMIN = 'L. Nguyen';

/** What changed between two parameter sets, e.g. "Penalties · cold-start 3 → 4" */
function changes(from: ScoreParams, to: ScoreParams) {
  const out = PARAM_ROWS.filter((r) => from[r.id] !== to[r.id]).map((r) => r.short);
  if (from.coldStart !== to.coldStart) out.push(`cold-start ${from.coldStart} → ${to.coldStart}`);
  return out;
}

type Correction = { homeowner: string; input: string; job: string; action: string; reason: string };
const BLANK_CORRECTION: Correction = { homeowner: '', input: '', job: '', action: '', reason: '' };
const INPUTS = [
  { value: 'no-show', label: 'No-show', points: 20 },
  { value: 'late cancel', label: 'Late cancel', points: 10 },
  { value: 'late payment', label: 'Late payment', points: 10 },
  { value: 'rating', label: 'Rating', points: 15 },
];

/** A made-up but steady score for a homeowner ID, and the score after a correction (reliability is 30% of it) */
function recompute(homeowner: string, input: string, action: string) {
  const digits = homeowner.replace(/\D/g, '');
  const before = 48 + (digits.split('').reduce((n, d) => n + Number(d), 0) % 27);
  const points = Math.round(((INPUTS.find((i) => i.value === input)?.points ?? 10) * 30) / 100);
  const after = Math.max(0, Math.min(100, action === 'void' ? before + points : before - points));
  return { before, after };
}

/**
 * AD38 Customer score parameters — Figma web 215:4239 "Customer score parameters (panel on AD11)" (J4 Admin, AW32).
 * Nav: AI agent, as Figma highlights. Opened from AD11's Customer score card (?from=policy), so the breadcrumb reads
 * Agent policy and guardrails / Customer score parameters as Figma draws it; from AD22 it carries ?from=flags.
 * Review change (redesign for the ~726px content column): Figma's two columns (Formula + Locked rules | Preview +
 * Score history) are stacked in working order: Formula, Preview before saving, Score history and audit, Locked rules.
 * Review change: Figma's tab row (Spend caps · Outreach rules · Ranking weights · Negotiation bounds · Customer score)
 * is AD11's sections; it's drawn as the admin underline tabs, and the first four open AD11 at that section
 * (?section=…&from=score-params). Figma's h1 "Agent policy and guardrails" and subtitle are kept.
 * Review change: "Vendor visibility · customer_score_visible" keeps Figma's copy, but in place of a switch it shows the
 * flag's state per metro (from AD22) and a Change button that opens AD22 on the customer-score flag
 * (?state=customer-score&from=score-params), Figma's hotspot from this row: the flag is changed only there, with
 * counsel's clearance and a reason.
 * Review change (actions, Figma draws the buttons only):
 * - Edit opens the value in a field in place (Done / Cancel); the cold-start stepper changes 1–10. Changed values show
 *   the old value under them, and Preview before saving shows Figma's impact line only once something changed.
 * - Save and recompute needs a change and a reason (blank; Admin Demo on the helper menu fills one, and a sample
 *   penalty change when nothing changed). Because the change moves many homeowners, the version waits for a second
 *   super-admin (Figma's "as AW5"): the card shows "Formula v2 · waiting for a second super-admin" with Approve
 *   (stands in for L. Nguyen, the second super-admin) and Withdraw. Approved, it's scheduled for Apr 1, 2027; the
 *   formula title gets a pill and every step is added to Score history.
 * - Correct an input opens a form under the table (homeowner, input, job, void or restore, reason; blank, Admin Demo
 *   fills it); saving adds the correction and the system's recompute to the history, as Figma's Mar 22 rows show.
 *   Export shows a banner (nothing downloads in the prototype). Banners show next to the card whose button was pressed
 *   (above Preview before saving, or under the history table), so they're in view.
 * Review change: screen codes in the copy became page names: the subtitle starts "Part of Agent policy and guardrails" (Figma: "AD11 · Customer score parameters (AD38)"), and "AD16 System audit log" / "logged on AD16" read "the System audit log".
 */
export default function CustomerScoreParameters(_: ScreenProps) {
  const state = useConfigState();
  const saved = state.score;
  const base = saved?.params ?? SCORE_V1;
  const pending = saved?.stage === 'pending';

  const [draft, setDraft] = useState<ScoreParams>(base);
  const [editingRow, setEditingRow] = useState<{ id: ScoreParamId; value: string } | null>(null);
  const [reason, setReason] = useState('');
  const [correcting, setCorrecting] = useState<Correction | null>(null);
  const [note, setNote] = useState<{ tone: 'success' | 'info'; text: string; where?: 'history' } | null>(null);

  const changed = changes(base, draft);
  const history: ScoreHistoryRow[] = [...SCORE_HISTORY, ...state.scoreHistory];
  const visibleIn = scoreVisibleIn(state);

  useDemoActions(
    correcting
      ? [
          {
            label: 'Admin Demo',
            onClick: () =>
              setCorrecting({
                homeowner: 'H-1127',
                input: 'late payment',
                job: 'J-4502',
                action: 'void',
                reason: 'Failed charge was the bank’s outage on Nov 12 (ticket T-2314); paid the next day.',
              }),
          },
        ]
      : !pending
        ? [
            {
              label: 'Admin Demo',
              onClick: () => {
                if (!changed.length)
                  setDraft({ ...draft, penalties: 'Late cancel −10 · no-show −20 · late payment −5 (failed charge unfixed 3 days, or owed unpaid 7 days)' });
                setReason('Beta data: payment penalty too harsh; most late payments were bank holds that cleared within a day.');
              },
            },
          ]
        : [],
  );

  const addHistory = (rows: ScoreHistoryRow[]) => updateConfig((s) => ({ ...s, scoreHistory: [...s.scoreHistory, ...rows] }));

  const saveVersion = () => {
    const version = (saved?.version ?? 1) + 1;
    updateConfig((s) => ({ ...s, score: { version, params: draft, reason: reason.trim(), stage: 'pending', effective: EFFECTIVE, prev: s.score } }));
    addHistory([{ when: 'Nov 18', change: `Formula v${version} saved (${changed.join(' · ')})`, by: 'You (Admin)', reason: reason.trim() }]);
    setReason('');
    setEditingRow(null);
    setNote({
      tone: 'success',
      text: `Formula v${version} saved. It moves more than 10 points for 276 homeowners, so a second super-admin must approve it before the recompute is scheduled for ${EFFECTIVE}. Logged to the system audit log.`,
    });
  };

  const discard = () => {
    setDraft(base);
    setEditingRow(null);
    setReason('');
    setNote({ tone: 'info', text: 'Discarded your changes. Nothing was saved; the parameters are as they were.' });
  };

  const formulaTitle = 'Formula v1 · live since Mar 15 (launch)';
  const banner = (where?: 'history') =>
    note && note.where === where ? (
      <Banner tone={note.tone} onClose={() => setNote(null)}>
        {note.text}
        {note.tone === 'success' && (
          <>
            {' '}
            <Link to={adminPath('AD16', '?from=score-params')}>View in the System audit log</Link>
          </>
        )}
      </Banner>
    ) : null;

  return (
    <AdminPage
      active="ai-agent"
      breadcrumb={useAdminCrumb('Customer score parameters')}
      title="Agent policy and guardrails"
      subtitle="Part of Agent policy and guardrails · super-admin edits, any admin views and corrects inputs"
    >
      <nav className="hc-support-tabs hc-ad38-tabs" aria-label="Agent policy sections">
        {TABS.map((t) => (
          <Link key={t.section} className="hc-support-tabs__tab hc-focus-ring" to={adminPath('AD11', `?section=${t.section}&from=score-params`)}>
            {t.label}
          </Link>
        ))}
        <span className="hc-support-tabs__tab" aria-current="page">
          Customer score
        </span>
      </nav>

      <Card gap={2}>
        <div className="hc-ad38-head">
          <h2 className="hc-large-bold">{formulaTitle}</h2>
          {saved && (
            <StatusPill
              label={saved.stage === 'pending' ? `v${saved.version} waiting for approval` : `v${saved.version} scheduled ${saved.effective}`}
              tone={saved.stage === 'pending' ? 'warning' : 'info'}
            />
          )}
        </div>
        <p className="hc-small hc-muted">All values are [P] until the owner confirms. score = 0.70 × rated average + 0.30 × reliability, 0–100.</p>
        {saved && (
          <p className="hc-small hc-muted">
            Showing v{saved.version}
            {saved.stage === 'pending' ? ', saved and waiting for a second super-admin' : `, live from ${saved.effective}`}. v1 stays live until then.
          </p>
        )}
        <div>
          {PARAM_ROWS.map((r) =>
            editingRow?.id === r.id ? (
              <div key={r.id} className="hc-ad38-edit">
                <Input label={r.label} required type="multiline" rows={2} value={editingRow.value} onValueChange={(value) => setEditingRow({ id: r.id, value })} />
                <div className="hc-support-actions hc-ad38-edit__actions">
                  <Button size="small" variant="secondary" onClick={() => setEditingRow(null)}>
                    Cancel
                  </Button>
                  <Button
                    size="small"
                    disabled={!editingRow.value.trim()}
                    onClick={() => {
                      setDraft({ ...draft, [r.id]: editingRow.value.trim() });
                      setEditingRow(null);
                    }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              <DetailRow
                key={r.id}
                label={r.label}
                value={
                  <>
                    {draft[r.id]}
                    {draft[r.id] !== base[r.id] && <span className="hc-ad38-was hc-small hc-muted">Was: {base[r.id]}</span>}
                  </>
                }
                actionDisabled={pending}
                onAction={() => setEditingRow({ id: r.id, value: draft[r.id] })}
              />
            ),
          )}
          <NumberStepper
            title="Cold-start threshold"
            helper={
              draft.coldStart !== base.coldStart
                ? `Rated jobs before vendors see a number; below it they see “New customer” · was ${base.coldStart}`
                : 'Rated jobs before vendors see a number; below it they see “New customer”'
            }
            value={draft.coldStart}
            min={1}
            max={10}
            disabled={pending}
            onValueChange={(coldStart) => setDraft({ ...draft, coldStart })}
          />
          <div className="hc-ad38-visibility">
            <span className="hc-ad38-visibility__text">
              <span className="hc-medium">Vendor visibility · customer_score_visible</span>
              <span className="hc-small hc-muted">
                Off at launch (#165). Score is computed but vendors don't see it. Turn on only after counsel clears Compliance Register item 15; every
                change is logged in the system audit log.
              </span>
            </span>
            <span className="hc-ad38-visibility__state">
              <StatusPill label={scoreVisibilityLabel(state)} tone={visibleIn.length ? 'success' : 'neutral'} />
              <Button size="small" variant="secondary" to={adminPath('AD22', '?state=customer-score&from=score-params')} aria-label="Change vendor visibility in Feature flags">
                Change
              </Button>
            </span>
          </div>
        </div>
      </Card>

      {banner()}

      <Card gap={2}>
        {pending && saved ? (
          <>
            <h2 className="hc-large-bold">Formula v{saved.version} · waiting for a second super-admin</h2>
            <p className="hc-small hc-muted">
              Phoenix: 212 homeowners move more than 10 points · 38 cross the cold-start line. Tucson: 64 · 9. Moving many homeowners needs a second
              super-admin (as AW5).
            </p>
            <DetailRow label="Changes" value={changes(saved.prev?.params ?? SCORE_V1, saved.params).join(' · ') || 'None'} />
            <DetailRow label="Reason" value={saved.reason} />
            <DetailRow label="Effective date" value={`${saved.effective} · open requests keep the score already shown`} />
            <div className="hc-support-actions">
              <Button
                onClick={() => {
                  updateConfig((s) => ({ ...s, score: s.score && { ...s.score, stage: 'scheduled' } }));
                  addHistory([{ when: 'Nov 18', change: `Formula v${saved.version} approved; recompute scheduled for ${saved.effective}`, by: SECOND_ADMIN, reason: 'Second super-admin (AW5)' }]);
                  setNote({ tone: 'success', text: `${SECOND_ADMIN} approved Formula v${saved.version}. Every homeowner’s score is recomputed on ${saved.effective}; open requests keep the score already shown.` });
                }}
              >
                Approve as {SECOND_ADMIN}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  updateConfig((s) => ({ ...s, score: s.score?.prev ?? null }));
                  addHistory([{ when: 'Nov 18', change: `Formula v${saved.version} withdrawn before approval`, by: 'You (Admin)', reason: 'Withdrawn' }]);
                  setDraft(saved.prev?.params ?? SCORE_V1);
                  setNote({ tone: 'info', text: `Withdrew Formula v${saved.version}. ${saved.prev ? `Formula v${saved.prev.version} stays scheduled for ${saved.prev.effective}.` : 'Formula v1 stays live.'}` });
                }}
              >
                Withdraw
              </Button>
            </div>
            <p className="hc-small hc-muted">Approve stands in for the second super-admin in the prototype.</p>
          </>
        ) : (
          <>
            <h2 className="hc-large-bold">Preview before saving</h2>
            {changed.length ? (
              <p className="hc-small hc-muted">
                Phoenix: 212 homeowners move more than 10 points · 38 cross the cold-start line. Tucson: 64 · 9. Moving many homeowners needs a second
                super-admin (as AW5).
              </p>
            ) : (
              <p className="hc-small hc-muted">Change a parameter above to preview how many homeowners move.</p>
            )}
            {changed.length > 0 && <p className="hc-medium">Changing: {changed.join(' · ')}</p>}
            <Input label="Reason for change" required placeholder="e.g. Beta data: payment penalty too harsh" value={reason} onValueChange={setReason} />
            <DetailRow label="Effective date" value={`${EFFECTIVE} · open requests keep the score already shown`} />
            <div className="hc-support-actions">
              <Button disabled={!changed.length || !reason.trim() || !!editingRow} onClick={saveVersion}>
                Save and recompute
              </Button>
              <Button variant="secondary" disabled={!changed.length} onClick={discard}>
                Discard
              </Button>
            </div>
          </>
        )}
      </Card>

      <Card gap={2}>
        <h2 className="hc-large-bold">Score history and audit</h2>
        <p className="hc-small hc-muted">
          Every parameter version, input correction and recompute is also written to{' '}
          <Link className="hc-ad38-link" to={adminPath('AD16', '?from=score-params')}>
            the System audit log
          </Link>
          .
        </p>
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-ad38-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Change</th>
                <th scope="col">By</th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i}>
                  <th scope="row" className="hc-ad38-when">
                    {h.when}
                  </th>
                  <td>{h.change}</td>
                  <td className="hc-ad38-by">{h.by}</td>
                  <td className="hc-ad38-reason">{h.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {correcting && (
          <CorrectionForm
            value={correcting}
            onChange={setCorrecting}
            onCancel={() => setCorrecting(null)}
            onSave={() => {
              const c = correcting;
              const input = INPUTS.find((i) => i.value === c.input)!;
              const { before, after } = recompute(c.homeowner, c.input, c.action);
              const verb = c.action === 'void' ? 'voided' : 'restored';
              addHistory([
                { when: 'Nov 18', change: `Input ${verb}: ${input.label.toLowerCase()} on job ${c.job.trim()}`, by: 'You (Admin)', reason: c.reason.trim() },
                { when: 'Nov 18', change: `Recompute: homeowner ${c.homeowner.trim()}, ${before} → ${after}`, by: 'System', reason: 'After correction' },
              ]);
              setCorrecting(null);
              setNote({ tone: 'success', where: 'history', text: `Input ${verb} on job ${c.job.trim()}. ${c.homeowner.trim()}’s score was recomputed: ${before} → ${after}.` });
            }}
          />
        )}
        {banner('history')}
        <div className="hc-support-actions">
          <Button
            variant="secondary"
            disabled={!!correcting}
            onClick={() => {
              setNote(null);
              setCorrecting(BLANK_CORRECTION);
            }}
          >
            Correct an input
          </Button>
          <Button variant="secondary" onClick={() => setNote({ tone: 'info', where: 'history', text: `Exported ${history.length} rows of score history as score-history-2026-11-18.csv.` })}>
            Export
          </Button>
        </div>
      </Card>

      <Card gap={2}>
        <h2 className="hc-large-bold">Locked rules (read-only)</h2>
        <ul className="hc-ad38-rules hc-small hc-muted">
          <li>Disputes raised by the homeowner and chargebacks are never inputs (#162).</li>
          <li>Vendors see one overall rating, no factors (#162 v2).</li>
          <li>Homeowners see their own score and factor types only; no appeal.</li>
          <li>Vendor ratings are held until the homeowner reviews or the 14-day window closes (#166); all three ratings required (#167).</li>
        </ul>
      </Card>
    </AdminPage>
  );
}

function CorrectionForm({
  value,
  onChange,
  onCancel,
  onSave,
}: {
  value: Correction;
  onChange: (c: Correction) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const ready = !!value.homeowner.trim() && !!value.input && !!value.job.trim() && !!value.action && !!value.reason.trim();
  return (
    <div className="hc-ad38-correct">
      <h3 className="hc-medium-semibold">Correct an input</h3>
      <div className="hc-support__grid2">
        <Input label="Homeowner" required placeholder="e.g. H-1093" value={value.homeowner} onValueChange={(homeowner) => onChange({ ...value, homeowner })} />
        <Input label="Job" required placeholder="e.g. J-4418" value={value.job} onValueChange={(job) => onChange({ ...value, job })} />
        <Select
          label="Input" required
          placeholder="Choose an input"
          options={INPUTS.map((i) => ({ value: i.value, label: i.label }))}
          value={value.input}
          onValueChange={(input) => onChange({ ...value, input })}
        />
        <Select
          label="Correction" required
          placeholder="Void or restore"
          options={[
            { value: 'void', label: 'Void the input' },
            { value: 'restore', label: 'Restore the input' },
          ]}
          value={value.action}
          onValueChange={(action) => onChange({ ...value, action })}
        />
      </div>
      <Input
        label="Reason" required
        type="multiline"
        placeholder="e.g. SW25 escalation #T-2291"
        helper="The score is recomputed at once and both steps are logged."
        value={value.reason}
        onValueChange={(reason) => onChange({ ...value, reason })}
      />
      <div className="hc-support-actions hc-ad38-correct__actions">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={!ready} onClick={onSave}>
          Save correction
        </Button>
      </div>
    </div>
  );
}
