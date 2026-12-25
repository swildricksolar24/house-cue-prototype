import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import './AD17-fees-pricing-surge-rules.css';

type Fee = {
  id: string;
  item: string;
  value: string;
  who: string;
  effective: string;
  /** Read-only rows show a pill instead of the value and can't be changed */
  readOnly?: string;
  /** Admin Demo's new value, when the value hasn't been changed */
  demoValue?: string;
};

const FEES: Fee[] = [
  { id: 'membership', item: 'Membership', value: '$4.99/mo or $49/yr per home (IAP or web checkout)', who: 'Homeowner', effective: 'Mar 15, 2027', demoValue: '$5.99/mo or $59/yr per home (IAP or web checkout)' },
  { id: 'packs', item: 'AI credit packs', value: '10 / 40 / 120 credits for $2.99 / $9.99 / $24.99 · IAP and web, same price · never expire · members only', who: 'Homeowner', effective: 'Mar 15, 2027', demoValue: '10 / 40 / 120 credits for $2.99 / $9.99 / $22.99 · IAP and web, same price · never expire · members only' },
  { id: 'included', item: 'Included credits', value: 'Members 240 a year (20 a month), rolls over to a 300 cap · Free 20 a month, no packs', who: 'Included', effective: 'Mar 15, 2027', demoValue: 'Members 300 a year (25 a month), rolls over to a 360 cap · Free 20 a month, no packs' },
  { id: 'usage', item: 'AI usage rates', value: 'Quote search 10 (only when a quote arrives) · live video coach 3/min, every tier · chat 0 · voice 0 · text/photo coaching 0 · emergencies 0', who: '—', effective: 'Mar 15, 2027', demoValue: 'Quote search 8 (only when a quote arrives) · live video coach 3/min, every tier · chat 0 · voice 0 · text/photo coaching 0 · emergencies 0' },
  { id: 'booking', item: 'Booking fee', value: 'Pro 2.5% · Free 5% of job value, locked at booking', who: 'Vendor', effective: 'Mar 15, 2027', demoValue: 'Pro 2.5% · Free 4.5% of job value, locked at booking' },
  { id: 'pro-plan', item: 'Pro plan', value: '$25/month · 3-month minimum · early cancel bills to month 3', who: 'Vendor', effective: 'Mar 15, 2027', demoValue: '$29/month · 3-month minimum · early cancel bills to month 3' },
  { id: 'conversion', item: 'Off-platform conversion fee', value: 'Booking fee at the vendor’s plan rate', who: 'Vendor', effective: 'Mar 15, 2027', demoValue: 'Booking fee at the Free plan rate (5%)' },
  { id: 'instant', item: 'Instant payout', value: '2.5% of the amount paid early', who: 'Vendor', effective: 'Mar 15, 2027', demoValue: '2.0% of the amount paid early' },
  { id: 'appeal', item: 'Dispute appeal', value: '$250 · refunded in full if upheld or partly upheld · waived under $500', who: 'Appealing party', effective: 'Mar 15, 2027', demoValue: '$200 · refunded in full if upheld or partly upheld · waived under $500' },
  { id: 'vetting', item: 'Vetting and re-checks', value: '', who: 'Vendor', effective: '—', readOnly: 'Read-only · provider cost' },
];
const feeById = (id: string) => FEES.find((f) => f.id === id);

const DATES = ['Dec 1, 2026', 'Jan 1, 2027', 'Mar 15, 2027', 'Apr 1, 2027', 'Jul 1, 2027'];

/** Figma's scheduled change, waiting to be published */
const DRAFT = { fee: 'instant', after: '2.0% of the amount paid early', effective: 'Apr 1, 2027' };

/* ---------------- What the admin changed on this visit (session only) ---------------- */

type Change = { fee: string; before: string; after: string; effective: string; reason: string };
type FeeState = { changes: Change[]; draft: 'open' | 'published' | 'discarded' };
const KEY = 'hc-admin-fees';
const signal = createSignal();
const readState = (): FeeState => ({ changes: [], draft: 'open', ...loadJson<Partial<FeeState>>('session', KEY, {}) });
function update(change: (s: FeeState) => FeeState) {
  saveJson('session', KEY, change(readState()));
  signal.emit();
}
function useFeeState() {
  signal.useChanges();
  return readState();
}

/** A fee's value now and the change waiting for its effective date (the latest one saved) */
function current(f: Fee, changes: Change[]) {
  const latest = [...changes].reverse().find((c) => c.fee === f.id);
  return { value: f.value, next: latest };
}

type Editing = { fee: string; value: string; effective: string; reason: string };

/**
 * AD17 Fees, pricing, surge rules — Figma web 215:3271 (J4 Admin) with the hotspot "Branch: Fee change with audit" to
 * the System audit log (AD16, frame 233:13352). Every price in one place. Nav: Money, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma's four columns (Item 220, Value, Who pays 160,
 * Effective 130) become three: Who pays moves to a muted line under the item, so Value gets the room it needs; a
 * Change button ends each row (Figma: none, only Propose change in the header). Vetting and re-checks keeps its
 * read-only pill and has no button.
 * Review change: Figma's two columns under the table (Scheduled change | the "Not set here" banner) are stacked.
 * Review change (actions, Figma draws the buttons only):
 * - Change opens an editor under its row; Propose change opens the same editor above the table with an Item menu. The
 *   new value and the effective date start from the current ones; the reason starts blank and is required (Admin Demo
 *   on the helper menu fills a reason, and a sample new value and Apr 1, 2027 when those haven't been changed). Save change needs a
 *   reason and a new value or date.
 * - Saving (no second approval, as Figma's note says) shows a success banner with a link to the System audit log
 *   (AD16, ?from=fees), the fee's row gets the new value under the current one with its date ("Pending" until then),
 *   and the change is listed in Scheduled change.
 * - Figma's own scheduled change (Instant payout 2.5% → 2.0%, Apr 1, 2027) is a draft: Publish change asks for the
 *   reason first, then does the same as Save change; Discard drops it, with a banner.
 */
export default function FeesPricingSurgeRules(_: ScreenProps) {
  const state = useFeeState();
  const [editing, setEditing] = useState<Editing | null>(null);
  /** Where the editor is: above the table (Propose change) or under a row */
  const [editorAt, setEditorAt] = useState<'top' | 'row'>('row');
  const [publishing, setPublishing] = useState(false);
  const [draftReason, setDraftReason] = useState('');
  const [note, setNote] = useState<{ tone: 'success' | 'info'; text: string; audit: boolean } | null>(null);

  const draftFee = feeById(DRAFT.fee)!;
  const draftOpen = state.draft === 'open';

  const startEdit = (f: Fee | null, at: 'top' | 'row') => {
    setEditorAt(at);
    setNote(null);
    setEditing(f ? { fee: f.id, value: f.value, effective: f.effective, reason: '' } : { fee: '', value: '', effective: '', reason: '' });
  };

  const save = (c: Change) => {
    update((s) => ({ ...s, changes: [...s.changes, c] }));
    setNote({ tone: 'success', text: `Change saved: ${feeById(c.fee)!.item}, ${c.after}, effective ${c.effective}. Logged to the audit trail with the before and after values, your reason and your admin ID.`, audit: true });
  };

  useDemoActions(
    [
      editing && editing.fee
        ? {
            label: 'Admin Demo',
            onClick: () => {
              const f = feeById(editing.fee)!;
              setEditing({
                ...editing,
                value: editing.value === f.value && f.demoValue ? f.demoValue : editing.value,
                effective: editing.effective === f.effective ? 'Apr 1, 2027' : editing.effective,
                reason: `Pricing review for 2027: ${f.item.toLowerCase()} moves to match what members and pros told us in the November survey.`,
              });
            },
          }
        : null,
      publishing && draftOpen
        ? {
            label: editing && editing.fee ? 'Admin Demo (scheduled change)' : 'Admin Demo',
            onClick: () => setDraftReason('Instant payouts cost us less since the new payout provider went live; passing the saving to pros.'),
          }
        : null,
    ].filter((a): a is { label: string; onClick: () => void } => !!a),
  );

  const editor = editing && (
    <FeeEditor
      editing={editing}
      withItem={editorAt === 'top'}
      onChange={setEditing}
      onCancel={() => setEditing(null)}
      onSave={() => {
        const f = feeById(editing.fee)!;
        save({ fee: f.id, before: current(f, state.changes).next?.after ?? f.value, after: editing.value.trim(), effective: editing.effective, reason: editing.reason.trim() });
        setEditing(null);
      }}
    />
  );

  return (
    <AdminPage
      active="money"
      breadcrumb={useAdminCrumb('Fees, pricing, surge rules')}
      title="Fees and pricing"
      subtitle="Every price in one place · changes apply only to jobs or terms that start after the effective date"
      actions={
        <Button disabled={!!editing && editorAt === 'top'} onClick={() => startEdit(null, 'top')}>
          Propose change
        </Button>
      }
    >
      {note && (
        <Banner tone={note.tone} onClose={() => setNote(null)}>
          {note.text}
          {note.audit && (
            <>
              {' '}
              <Link to={adminPath('AD16', '?from=fees')}>View in the System audit log</Link>
            </>
          )}
        </Banner>
      )}
      {editorAt === 'top' && editor && <Card gap={3}>{editor}</Card>}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-ad17-table">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Value</th>
              <th scope="col">Effective</th>
              <th scope="col">
                <span className="hc-visually-hidden">Change</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {FEES.map((f) => {
              const { value, next } = current(f, state.changes);
              const open = editorAt === 'row' && editing?.fee === f.id;
              return (
                <Fragment key={f.id}>
                  <tr className={open ? 'is-current' : undefined}>
                    <th scope="row">
                      <span className="hc-admin-cell">
                        <span>{f.item}</span>
                        <span className="hc-small hc-muted">Who pays: {f.who}</span>
                      </span>
                    </th>
                    <td>
                      {f.readOnly ? (
                        <StatusPill label={f.readOnly} tone="neutral" />
                      ) : (
                        <span className="hc-admin-cell">
                          <span>{value}</span>
                          {next && (
                            <span className="hc-small hc-muted">
                              From {next.effective}: {next.after}
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="hc-ad17-nowrap">
                      <span className="hc-admin-cell">
                        <span>{f.effective}</span>
                        {next && <StatusPill label="Pending" tone="info" />}
                      </span>
                    </td>
                    <td className="hc-ad17-action">
                      {!f.readOnly && (
                        <Button size="small" variant="secondary" disabled={open} onClick={() => startEdit(f, 'row')} aria-label={`Change ${f.item}`}>
                          Change
                        </Button>
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr className="is-current hc-ad17-editrow">
                      <td colSpan={4}>{editor}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <Card gap={2}>
        <h2 className="hc-large-bold">Scheduled change</h2>
        {draftOpen && (
          <div className="hc-ad17-change">
            <p className="hc-medium">Instant payout 2.5% → 2.0%, effective Apr 1, 2027.</p>
            <p className="hc-small hc-muted">Logged to audit trail: before/after values and your admin ID. No second approval needed.</p>
            {publishing && (
              <Input
                label="Reason" required
                type="multiline"
                placeholder="Why this price changes"
                value={draftReason}
                onValueChange={setDraftReason}
              />
            )}
            <div className="hc-support-actions">
              <Button
                disabled={publishing && !draftReason.trim()}
                onClick={() => {
                  if (!publishing) {
                    setPublishing(true);
                    return;
                  }
                  save({ fee: draftFee.id, before: draftFee.value, after: DRAFT.after, effective: DRAFT.effective, reason: draftReason.trim() });
                  update((s) => ({ ...s, draft: 'published' }));
                  setPublishing(false);
                }}
              >
                Publish change
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  update((s) => ({ ...s, draft: 'discarded' }));
                  setPublishing(false);
                  setNote({ tone: 'info', text: 'Discarded the scheduled change to Instant payout. Nothing was published; the fee stays at 2.5%.', audit: false });
                }}
              >
                Discard
              </Button>
            </div>
          </div>
        )}
        {state.changes.map((c, i) => (
          <div key={i} className="hc-ad17-change hc-ad17-change--done">
            <div className="hc-ad17-change__head">
              <p className="hc-medium-semibold">{feeById(c.fee)!.item}</p>
              <StatusPill label={`Effective ${c.effective}`} tone="info" />
            </div>
            <p className="hc-medium">
              {c.before} → {c.after}
            </p>
            <p className="hc-small hc-muted">Reason: {c.reason}</p>
          </div>
        ))}
        {!draftOpen && !state.changes.length && <p className="hc-medium hc-muted">No changes scheduled.</p>}
      </Card>

      <Banner tone="info" title="Not set here">
        Emergency surcharges, trip fees and estimate fees are set by each vendor, carry no HouseCue fee, and have no cap at launch (monitored).
      </Banner>
    </AdminPage>
  );
}

function FeeEditor({
  editing,
  withItem,
  onChange,
  onCancel,
  onSave,
}: {
  editing: Editing;
  withItem: boolean;
  onChange: (e: Editing) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const f = feeById(editing.fee);
  const changed = !!f && (editing.value.trim() !== f.value || editing.effective !== f.effective);
  const ready = !!f && changed && !!editing.value.trim() && !!editing.reason.trim();
  return (
    <div className="hc-ad17-editor">
      {withItem && <h2 className="hc-large-bold">Propose change</h2>}
      {withItem && (
        <Select
          label="Item" required
          placeholder="Choose a fee or price"
          options={FEES.filter((x) => !x.readOnly).map((x) => ({ value: x.id, label: x.item }))}
          value={editing.fee}
          onValueChange={(id) => {
            const x = feeById(id)!;
            onChange({ fee: id, value: x.value, effective: x.effective, reason: editing.reason });
          }}
        />
      )}
      {f && (
        <>
          <div className="hc-ad17-editor__row">
            <Input label="New value" required value={editing.value} onValueChange={(value) => onChange({ ...editing, value })} />
            <Select
              label="Effective"
              options={DATES.map((d) => ({ value: d, label: d }))}
              value={editing.effective}
              onValueChange={(effective) => onChange({ ...editing, effective })}
            />
          </div>
          <Input
            label="Reason" required
            type="multiline"
            placeholder="Why this price changes"
            helper="Logged to the audit trail with the before and after values and your admin ID."
            value={editing.reason}
            onValueChange={(reason) => onChange({ ...editing, reason })}
          />
        </>
      )}
      <div className="hc-ad17-editor__actions">
        {f && !changed && <p className="hc-small hc-muted">Change the value or the date to save.</p>}
        <div className="hc-support-actions">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!ready} onClick={onSave}>
            Save change
          </Button>
        </div>
      </div>
    </div>
  );
}
