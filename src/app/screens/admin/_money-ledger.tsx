import { Fragment, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { useDemoActions } from '../../prototype/DemoTools';
import { useSupportState } from '../support/_support-data';
import { AdminPage, RowLink, adminPath, useAdminCrumb } from './_admin';
import {
  CLAWBACKS,
  LEDGER_FILTERS,
  OVERRIDE_CODES,
  OVERRIDE_PLANS,
  SUBSCRIPTIONS,
  SUB_COUNTS,
  clawbackNow,
  dayLabel,
  extendSubDeadline,
  ledgerNow,
  money,
  overridePlan,
  retrySubCharge,
  setPaymentPlan,
  subscriptionNow,
  useMoneyState,
  writeOff,
  type LedgerFilter,
} from './_money-data';
import './AD07-payments-and-holdback-ledger.css';
import './AD33-clawbacks-and-freezes.css';
import './AD37-vendor-subscriptions.css';

/**
 * The Payments and holdback ledger page (AD07) with its three tabs, as Figma draws them: Ledger (AD07), Clawbacks and
 * freezes (AD33) and Vendor subscriptions (AD37). Each screen file renders this page with its tab selected; switching
 * tabs opens the tab's own address (same page, the tab's journey step), keeping where the page was opened from.
 */
export type MoneyTab = 'ledger' | 'clawbacks' | 'subscriptions';
const TABS: { key: MoneyTab; label: string; code: string; crumb: string }[] = [
  { key: 'ledger', label: 'Ledger', code: 'AD07', crumb: 'Payments and holdback ledger' },
  { key: 'clawbacks', label: 'Clawbacks and freezes', code: 'AD33', crumb: 'Clawbacks and freezes' },
  { key: 'subscriptions', label: 'Vendor subscriptions', code: 'AD37', crumb: 'Vendor subscriptions' },
];

/** A yes/no step before an override or a money decision takes effect */
export function ConfirmStep({
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="hc-ad07-confirm" role="group" aria-label={title}>
      <p className="hc-medium-semibold">{title}</p>
      {children && <p className="hc-small hc-muted">{children}</p>}
      <div className="hc-support-actions">
        <Button size="small" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button size="small" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** "$40" → 40 (NaN when there's no number) */
const amountOf = (v: string) => (v.trim() ? Number(v.replace(/[^\d.]/g, '')) : NaN);

export function MoneyPage({ tab }: { tab: MoneyTab }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const current = TABS.find((t) => t.key === tab)!;
  const crumb = useAdminCrumb(current.crumb);
  const [note, setNote] = useState<string | null>(null);
  const from = params.get('from');

  return (
    <AdminPage
      active="money"
      breadcrumb={crumb}
      title="Payments and holdback ledger"
      subtitle="Every charge, hold, fee, holdback, release, refund and payout"
      actions={
        tab === 'ledger' ? (
          <Button variant="secondary" to={adminPath('AD21', '?from=ledger')}>
            Export
          </Button>
        ) : undefined
      }
    >
      <div className="hc-support-tabs" role="tablist" aria-label="Ledger sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            id={`hc-ad07-tab-${t.key}`}
            type="button"
            role="tab"
            className="hc-support-tabs__tab hc-focus-ring"
            aria-selected={tab === t.key}
            aria-controls="hc-ad07-panel"
            onClick={() => t.key !== tab && navigate(adminPath(t.code, from ? `?from=${from}` : ''), { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      <div id="hc-ad07-panel" role="tabpanel" aria-labelledby={`hc-ad07-tab-${tab}`} className="hc-support__stack">
        {tab === 'ledger' && <LedgerTab />}
        {tab === 'clawbacks' && <ClawbacksTab onDone={setNote} />}
        {tab === 'subscriptions' && <SubscriptionsTab onDone={setNote} />}
      </div>
    </AdminPage>
  );
}

/* ---------------- Ledger ---------------- */

function LedgerTab() {
  const s = useMoneyState();
  const { marks } = useSupportState();
  const rows = ledgerNow(s, marks);
  const [filter, setFilter] = useState<LedgerFilter | 'All types'>('All types');
  const shown = filter === 'All types' ? rows : rows.filter((r) => r.filter === filter);

  return (
    <>
      <Banner tone="info" title="Release precondition: verification pass">
        A hold releases only after the photos are consistent with the spec, then on sign-off or the 72 h auto-approve.
        Clocks pause during rater review. Fee credits are drawn before any vendor fee.
      </Banner>
      <ChipGroup aria-label="Filter by type">
        {(['All types', ...LEDGER_FILTERS] as const).map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f} · {f === 'All types' ? rows.length : rows.filter((r) => r.filter === f).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Entry</th>
              <th scope="col">Job · party</th>
              <th scope="col">Amount · rate locked</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const entry = (
                <span className="hc-admin-cell">
                  <span>{r.type}</span>
                  <span className="hc-small hc-muted">{r.time}</span>
                </span>
              );
              return (
                <tr key={r.id}>
                  <th scope="row">{r.payout ? <RowLink to={adminPath('AD08', `?job=${r.payout}&from=ledger`)}>{entry}</RowLink> : entry}</th>
                  <td>
                    <span className="hc-admin-cell">
                      <span>{r.job}</span>
                      <span className="hc-small hc-muted">{r.party}</span>
                    </span>
                  </td>
                  <td>
                    <span className="hc-admin-cell">
                      <span className="hc-admin-nowrap">{r.amount}</span>
                      <span className="hc-small hc-muted">{r.rate}</span>
                    </span>
                  </td>
                  <td>
                    <StatusPill label={r.status.label} tone={r.status.tone} />
                  </td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={4} className="hc-muted">
                  No {filter.toLowerCase()} in the ledger.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="hc-small hc-muted">
        A row of a held payout opens it; every held payout, paused release and failed payout is on{' '}
        <Link className="hc-link" to={adminPath('AD08', '?from=ledger')}>
          Payout release and overrides
        </Link>
        .
      </p>
    </>
  );
}

/* ---------------- Clawbacks and freezes ---------------- */

type ClawForm = { option: '' | 'plan' | 'writeoff'; amount: string; reason: string };
const blankClaw: ClawForm = { option: '', amount: '', reason: '' };

function ClawbacksTab({ onDone }: { onDone: (note: string) => void }) {
  const s = useMoneyState();
  const rows = CLAWBACKS.map((c) => clawbackNow(c, s));
  // Figma's card shows the frozen Phoenix vendor; it starts open
  const [open, setOpen] = useState<string | null>('papago');
  const [form, setForm] = useState<ClawForm>(blankClaw);
  const [confirming, setConfirming] = useState(false);
  const openRow = rows.find((r) => r.id === open);

  useDemoActions(
    openRow && openRow.owedNow > 0 ? [{ label: 'Admin Demo', onClick: () => setForm({ ...openRow.demo }) }] : [],
  );

  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    setForm(blankClaw);
    setConfirming(false);
  };
  const totalOwed = rows.reduce((n, r) => n + r.owedNow, 0);
  const frozen = rows.filter((r) => r.frozen && r.owedNow > 0).length;

  return (
    <>
      <div className="hc-support__grid3">
        <StatTile label="Owed to HouseCue" value={money(totalOwed)} meta={plural(rows.filter((r) => r.owedNow > 0).length, 'vendor')} />
        <StatTile label="Recovered" value={money(rows.reduce((n, r) => n + r.recovered, 0))} meta="From payouts" />
        <StatTile label="Frozen" value={frozen} meta="Payouts stop until paid" />
      </div>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad33-table">
          <thead>
            <tr>
              <th scope="col">Vendor</th>
              <th scope="col">Owed · recovered</th>
              <th scope="col">Due</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const expanded = r.id === open;
              const amount = amountOf(form.amount);
              const amountOk = amount > 0 && (form.option !== 'writeoff' || amount <= r.owedNow);
              const ready = form.option && amountOk && form.reason.trim();
              const apply = () => {
                if (form.option === 'plan') {
                  setPaymentPlan(r, amount, form.reason.trim());
                  onDone(`Payment plan set for ${r.vendor}: ${money(amount)} a week from payouts.${r.frozen ? ' They stay Frozen until paid in full.' : ''}`);
                } else {
                  writeOff(r, amount, form.reason.trim());
                  onDone(`Wrote off ${money(amount)} for ${r.vendor}. Logged to the system audit log.`);
                }
                setForm(blankClaw);
                setConfirming(false);
              };
              return (
                <Fragment key={r.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad33-${r.id}`}
                        onClick={() => toggle(r.id)}
                      >
                        <span>{r.vendor}</span>
                        <span className="hc-small hc-muted">
                          {r.metro} · {r.why}
                        </span>
                      </button>
                    </th>
                    <td className="hc-admin-nowrap">
                      {money(r.owedNow)} · {money(r.recovered)}
                    </td>
                    <td className="hc-admin-nowrap">{r.due}</td>
                    <td>
                      <StatusPill label={r.status.label} tone={r.status.tone} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad33-${r.id}`} className="hc-ad07-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad07-detail__body">
                          <div className="hc-ad07-detail__facts">
                            <h2 className="hc-large-bold">
                              {r.vendor}
                              {r.frozen && r.owedNow > 0 ? ' · frozen' : ''}
                            </h2>
                            <dl className="hc-support-kv">
                              <div>
                                <dt>Owed</dt>
                                <dd>
                                  {money(r.owedNow)} · {r.why}
                                </dd>
                              </div>
                              <div>
                                <dt>Recovered</dt>
                                <dd>
                                  {money(r.recovered)}
                                  {r.recoveredFrom && ` ${r.recoveredFrom}`}
                                </dd>
                              </div>
                              {r.facts.map(([k, v]) => (
                                <div key={k}>
                                  <dt>{k}</dt>
                                  <dd>{v}</dd>
                                </div>
                              ))}
                              {r.plan && (
                                <div>
                                  <dt>Payment plan</dt>
                                  <dd>{money(r.plan.weekly)} a week from payouts</dd>
                                </div>
                              )}
                              {r.writtenOff > 0 && (
                                <div>
                                  <dt>Written off</dt>
                                  <dd>{money(r.writtenOff)}</dd>
                                </div>
                              )}
                            </dl>
                          </div>
                          {r.owedNow > 0 ? (
                            <div className="hc-ad07-detail__form">
                              <span className="hc-input__label">
                                What to do
                                <RequiredMark />
                              </span>
                              <div role="radiogroup" aria-label="What to do" className="hc-ad07-options">
                                <OptionCard
                                  title="Set a payment plan"
                                  description={
                                    r.frozen
                                      ? 'e.g. $65 a week from payouts · stays Frozen until paid in full'
                                      : 'e.g. $40 a week from payouts · no freeze while it’s paid'
                                  }
                                  selected={form.option === 'plan'}
                                  onClick={() => setForm({ ...form, option: 'plan' })}
                                  disabled={confirming}
                                />
                                <OptionCard
                                  title="Write off an amount"
                                  selected={form.option === 'writeoff'}
                                  onClick={() => setForm({ ...form, option: 'writeoff' })}
                                  disabled={confirming}
                                />
                              </div>
                              {form.option && (
                                <Input
                                  label={form.option === 'plan' ? 'Amount a week' : 'Amount to write off'} required
                                  value={form.amount}
                                  onValueChange={(v) => setForm({ ...form, amount: v })}
                                  error={form.amount && !amountOk ? `Up to ${money(r.owedNow)}` : undefined}
                                  disabled={confirming}
                                />
                              )}
                              <Input
                                label="Reason" required
                                value={form.reason}
                                onValueChange={(v) => setForm({ ...form, reason: v })}
                                disabled={confirming}
                              />
                              {confirming ? (
                                <ConfirmStep
                                  title={
                                    form.option === 'plan'
                                      ? `Recover ${money(amount)} a week from payouts to ${r.vendor}?`
                                      : `Write off ${money(amount)} of the ${money(r.owedNow)} ${r.vendor} owes?`
                                  }
                                  confirmLabel={form.option === 'plan' ? 'Set the plan' : 'Write it off'}
                                  onConfirm={apply}
                                  onCancel={() => setConfirming(false)}
                                >
                                  Logged to the system audit log.
                                </ConfirmStep>
                              ) : (
                                <Button className="hc-support__start" disabled={!ready} onClick={() => setConfirming(true)}>
                                  Save
                                </Button>
                              )}
                            </div>
                          ) : (
                            <p className="hc-medium hc-muted">Nothing left to recover.</p>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hc-small hc-muted">Recovery is tried from the next payouts; the vendor can also pay directly.</p>
    </>
  );
}

/* ---------------- Vendor subscriptions ---------------- */

type SubAction = '' | 'extend' | 'override';
type OverrideForm = { plan: string; start: string; end: string; code: string; note: string };
const blankOverride: OverrideForm = { plan: '', start: '', end: '', code: '', note: '' };
const ADMIN_TODAY = new Date(2026, 10, 18);

function SubscriptionsTab({ onDone }: { onDone: (note: string) => void }) {
  const s = useMoneyState();
  const rows = SUBSCRIPTIONS.map((sub) => subscriptionNow(sub, s));
  const [open, setOpen] = useState<string | null>('ironwood');
  const [action, setAction] = useState<SubAction>('');
  const [reason, setReason] = useState('');
  const [form, setForm] = useState<OverrideForm>(blankOverride);
  const [confirming, setConfirming] = useState(false);

  useDemoActions(
    action === 'extend'
      ? [{ label: 'Admin Demo', onClick: () => setReason('Card renewed; the bank needs a few days') }]
      : action === 'override'
        ? [
            {
              label: 'Admin Demo',
              onClick: () => setForm({ plan: 'Pro (comped)', start: '2026-11-18', end: '2026-12-18', code: 'Goodwill', note: 'One more month comped as goodwill' }),
            },
          ]
        : [],
  );

  const reset = () => {
    setAction('');
    setReason('');
    setForm(blankOverride);
    setConfirming(false);
  };
  // Tiles: Figma's platform counts, moved by what was done to these rows
  const base = SUBSCRIPTIONS.map((sub) => subscriptionNow(sub, { payouts: {}, retried: false, clawbacks: {}, subs: {}, log: [] }));
  const count = (list: typeof rows, test: (r: (typeof rows)[number]) => boolean) => list.filter(test).length;
  const paying = SUB_COUNTS.paying + count(rows, (r) => r.plan === 'Pro') - count(base, (r) => r.plan === 'Pro');
  const promo = SUB_COUNTS.promo + count(rows, (r) => r.plan === 'Pro (comped)') - count(base, (r) => r.plan === 'Pro (comped)');
  const grace = SUB_COUNTS.grace + count(rows, (r) => r.inGrace) - count(base, (r) => r.inGrace);

  return (
    <>
      <div className="hc-support__tiles">
        <StatTile label="Pro (paying)" value={paying} />
        <StatTile label="Pro (launch promo)" value={promo} meta={`${SUB_COUNTS.promoCap - promo} of ${SUB_COUNTS.promoCap} spots left`} />
        <StatTile label="In grace" value={grace} meta="7-day revert" />
        <StatTile label="Minimum ending in 30 days" value={SUB_COUNTS.minimumEnding} />
      </div>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad37-table">
          <thead>
            <tr>
              <th scope="col">Vendor</th>
              <th scope="col">Plan · next bill</th>
              <th scope="col">Minimum ends</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const expanded = r.id === open;
              const overrideReady = form.plan && form.start && form.end && form.end > form.start && form.code && form.note.trim();
              const newRevert = 'Dec 2';
              return (
                <Fragment key={r.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad37-${r.id}`}
                        onClick={() => {
                          setOpen(expanded ? null : r.id);
                          reset();
                        }}
                      >
                        <span>{r.vendor}</span>
                        <span className="hc-small hc-muted">{r.metro}</span>
                      </button>
                    </th>
                    <td>
                      <span className="hc-admin-cell">
                        <span>{r.plan}</span>
                        {r.nextBill !== '—' && <span className="hc-small hc-muted">Next bill {r.nextBill}</span>}
                      </span>
                    </td>
                    <td className="hc-admin-nowrap">{r.minimumEnds}</td>
                    <td>
                      <StatusPill label={r.status.label} tone={r.status.tone} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad37-${r.id}`} className="hc-ad07-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad07-detail__body">
                          <div className="hc-ad07-detail__facts">
                            <h2 className="hc-large-bold">{r.vendor}</h2>
                            <dl className="hc-support-kv">
                              {r.failedCharge && (
                                <div>
                                  <dt>Failed charge</dt>
                                  <dd>{r.decision.charged ? 'Paid on retry · $25' : r.failedCharge}</dd>
                                </div>
                              )}
                              {r.inGrace && r.revert && (
                                <div>
                                  <dt>Revert to Free</dt>
                                  <dd>{r.revert}</dd>
                                </div>
                              )}
                              {r.decision.override && (
                                <div>
                                  <dt>Override</dt>
                                  <dd>
                                    {r.decision.override.plan} · {dayLabel(r.decision.override.start)} – {dayLabel(r.decision.override.end)} ·{' '}
                                    {r.decision.override.code}
                                  </dd>
                                </div>
                              )}
                              {!r.failedCharge && !r.decision.override && (
                                <div>
                                  <dt>Billing</dt>
                                  <dd>{r.plan === 'Free' ? 'No subscription · 5% booking fee' : 'Nothing owed'}</dd>
                                </div>
                              )}
                            </dl>
                          </div>
                          <div className="hc-ad07-detail__form">
                            {!action && (
                              <div className="hc-support-actions">
                                <Button
                                  variant="secondary"
                                  disabled={!r.inGrace}
                                  onClick={() => {
                                    retrySubCharge(r);
                                    onDone(`Charged $25 to ${r.vendor}’s card. They’re out of grace and stay on Pro.`);
                                  }}
                                >
                                  Retry charge
                                </Button>
                                <Button variant="secondary" disabled={!r.inGrace || !!r.decision.extendedTo} onClick={() => setAction('extend')}>
                                  Extend deadline
                                </Button>
                                <Button onClick={() => setAction('override')}>Override plan</Button>
                              </div>
                            )}
                            {action === 'extend' && (
                              <>
                                <p className="hc-medium">
                                  Give {r.vendor} 7 more days: revert to Free on {newRevert} if no payout.
                                </p>
                                <Input label="Reason" required value={reason} onValueChange={setReason} disabled={confirming} />
                                {confirming ? (
                                  <ConfirmStep
                                    title={`Move ${r.vendor}’s revert to ${newRevert}?`}
                                    confirmLabel="Extend deadline"
                                    onConfirm={() => {
                                      extendSubDeadline(r, newRevert);
                                      onDone(`${r.vendor} now reverts to Free on ${newRevert} if no payout.`);
                                      reset();
                                    }}
                                    onCancel={() => setConfirming(false)}
                                  >
                                    Logged to the system audit log.
                                  </ConfirmStep>
                                ) : (
                                  <div className="hc-support-actions">
                                    <Button disabled={!reason.trim()} onClick={() => setConfirming(true)}>
                                      Save
                                    </Button>
                                    <Button variant="secondary" onClick={reset}>
                                      Cancel
                                    </Button>
                                  </div>
                                )}
                              </>
                            )}
                            {action === 'override' && (
                              <>
                                <div className="hc-support__grid2">
                                  <Select
                                    label="Plan" required
                                    value={form.plan}
                                    onValueChange={(v) => setForm({ ...form, plan: v })}
                                    options={OVERRIDE_PLANS.filter((p) => p !== r.plan || p === 'Pro (comped)').map((p) => ({ value: p, label: p }))}
                                    disabled={confirming}
                                  />
                                  <Select
                                    label="Reason code" required
                                    value={form.code}
                                    onValueChange={(v) => setForm({ ...form, code: v })}
                                    options={OVERRIDE_CODES.map((c) => ({ value: c, label: c }))}
                                    disabled={confirming}
                                  />
                                  <DatePicker label="Start" required value={form.start} onValueChange={(v) => setForm({ ...form, start: v })} today={ADMIN_TODAY} disabled={confirming} />
                                  <DatePicker
                                    label="End" required
                                    value={form.end}
                                    onValueChange={(v) => setForm({ ...form, end: v })}
                                    today={ADMIN_TODAY}
                                    error={form.start && form.end && form.end <= form.start ? 'After the start' : undefined}
                                    disabled={confirming}
                                  />
                                </div>
                                <Input label="Note" required value={form.note} onValueChange={(v) => setForm({ ...form, note: v })} disabled={confirming} />
                                {confirming ? (
                                  <ConfirmStep
                                    title={`Put ${r.vendor} on ${form.plan} from ${dayLabel(form.start)} to ${dayLabel(form.end)}?`}
                                    confirmLabel="Override plan"
                                    onConfirm={() => {
                                      overridePlan(r, { ...form, note: form.note.trim() });
                                      onDone(`${r.vendor} is on ${form.plan} until ${dayLabel(form.end)}. Logged to the system audit log.`);
                                      reset();
                                    }}
                                    onCancel={() => setConfirming(false)}
                                  >
                                    {form.code} · {form.note.trim()}
                                  </ConfirmStep>
                                ) : (
                                  <div className="hc-support-actions">
                                    <Button disabled={!overrideReady} onClick={() => setConfirming(true)}>
                                      Save
                                    </Button>
                                    <Button variant="secondary" onClick={reset}>
                                      Cancel
                                    </Button>
                                  </div>
                                )}
                              </>
                            )}
                            <p className="hc-small hc-muted">
                              Overrides need a start, an end, a reason code and a note. Cohort comps need a super-admin.
                            </p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
