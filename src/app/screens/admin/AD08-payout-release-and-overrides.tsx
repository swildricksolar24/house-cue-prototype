import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Icon } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { useSupportState } from '../support/_support-data';
import { AdminPage, RowLink, adminPath, useAdminCrumb } from './_admin';
import {
  FAILED_PAYOUT,
  dayLabel,
  extendHold,
  money,
  releasePayout,
  retryPayout,
  useMoneyState,
  usePayouts,
  type PayoutNow,
} from './_money-data';
import { ConfirmStep } from './_money-ledger';
import './AD07-payments-and-holdback-ledger.css';
import './AD08-payout-release-and-overrides.css';

const SUBTITLE = 'Release a holdback early, extend a hold, or retry a failed payout · every override needs a reason';

/**
 * AD08 Payout release and overrides — Figma web 215:2673 (J4 Admin; the same frame in the Nov 17 beta flow, 486:75973,
 * with the Admin breadcrumb). Held payouts and the overrides on them: release a holdback early, extend a hold, retry a
 * failed payout; every override needs a reason. Opened from the ledger (AD07) and AD01's Held funds tile and alert.
 * Data: _money-data.ts (shared with AD07, AD33 and AD37).
 * Review changes (redesign for the ~726px content column):
 * - Figma draws one job (J-19004) with its funds and failed payouts beside a 440px Override card. Here the page lists
 *   every held payout (job with the pro and metro under it, held amount with the holdback under it, status with why
 *   under it), with tiles for what's held, paused, past its release date and released by you; a row opens that job's
 *   page (?job=…&from=payouts): "Payout overrides · job J-19004", its funds, then the Override card under them
 *   (stacked, not side by side). Failed payouts sits on the list page (it isn't about one job).
 * - J-19004 agrees with the support console: its $650 is held while the homeowner's appeal is with admin (Figma: $557.50
 *   released, a warranty claim open), so its open item is the appeal, Release holdback early is off until AD09 rules,
 *   and Extend the hold reads "While the appeal is open" (Figma: "While the warranty claim is open").
 * - The paused releases are support's open photo-review cases (SS25): the water heater repair (J-20931, $383, Figma's
 *   ledger numbers) and SS25's five other cases, so the banner says 6 (Figma: 3), counted from the rows. A decision on
 *   SS25 resumes the clock here (Awaiting sign-off) or keeps the hold (Fix requested / Retake asked). A release needs a
 *   verification pass, so Release is off while a job is paused.
 * - The two holds past their release date (AD01's alert) are added: their holdbacks can be released.
 * - Figma's "Vendor · $212.40" failed payout is Ironwood Plumbing's; Retry payout sends it again (row and ledger update).
 * - The override starts blank (Figma shows Extend the hold, Jan 9, 2027 and a reason filled in); Admin Demo on the helper
 *   menu fills it. Save override asks to confirm, then the job's status, the tiles and the ledger (AD07) change.
 * - The list page has buttons to the ledger and to Clawbacks and freezes (AD33, the journey's next step).
 */
export default function PayoutReleaseAndOverrides(_: ScreenProps) {
  const [params] = useSearchParams();
  const { marks } = useSupportState();
  const payouts = usePayouts(marks);
  const job = payouts.find((p) => p.id === params.get('job'));
  return job ? <JobOverrides p={job} payouts={payouts} /> : <PayoutList payouts={payouts} />;
}

/** The warning over both views: how many releases are paused for photo review */
function PausedBanner({ payouts }: { payouts: PayoutNow[] }) {
  const paused = payouts.filter((p) => p.paused).length;
  if (!paused) return null;
  return (
    <Banner tone="warning" title={`${plural(paused, 'release')} paused for photo review`}>
      Their 72-hour clocks are paused while a rater or adjudicator (SS25) reviews. An early release still needs a
      verification pass.
    </Banner>
  );
}

function PayoutList({ payouts }: { payouts: PayoutNow[] }) {
  const s = useMoneyState();
  const crumb = useAdminCrumb('Payout release and overrides');
  const [note, setNote] = useState<string | null>(null);
  const held = payouts.filter((p) => p.heldNow > 0);
  const releasedByYou = payouts.filter((p) => p.releasedNow).reduce((n, p) => n + p.held, 0);
  const overdue = payouts.filter((p) => p.kind === 'overdue' && !p.releasedNow && p.status.label === 'Past release date').length;

  return (
    <AdminPage
      active="money"
      breadcrumb={crumb}
      title="Payout release and overrides"
      subtitle={SUBTITLE}
      actions={
        <>
          <Button variant="secondary" to={adminPath('AD07', '?from=payouts')}>
            Ledger
          </Button>
          <Button variant="secondary" to={adminPath('AD33', '?from=payouts')}>
            Clawbacks and freezes
          </Button>
        </>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      <PausedBanner payouts={payouts} />
      <div className="hc-support__tiles">
        <StatTile label="Held on these jobs" value={money(held.reduce((n, p) => n + p.heldNow, 0))} meta={plural(held.length, 'job')} />
        <StatTile label="Paused for review" value={payouts.filter((p) => p.paused).length} meta="Clocks paused (SS25)" />
        <StatTile label="Past release date" value={overdue} meta="Release or extend" className={overdue ? 'hc-support__tile-alert' : undefined} />
        <StatTile label="Released by you" value={money(releasedByYou)} meta="This session" />
      </div>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Job</th>
              <th scope="col">Held · holdback</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  <RowLink to={adminPath('AD08', `?job=${p.id}&from=payouts`)}>
                    <span className="hc-admin-cell">
                      <span>{p.job}</span>
                      <span className="hc-small hc-muted">
                        {p.id} · {p.pro} · {p.metro}
                      </span>
                    </span>
                  </RowLink>
                </th>
                <td>
                  <span className="hc-admin-cell">
                    <span className="hc-admin-nowrap">{money(p.heldNow)}</span>
                    <span className="hc-small hc-muted hc-admin-nowrap">holdback {money(p.holdback)}</span>
                  </span>
                </td>
                <td>
                  <span className="hc-admin-cell">
                    <StatusPill className="hc-ad08-pill" label={p.status.label} tone={p.status.tone} />
                    <span className="hc-small hc-muted">{p.why}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Card gap={3}>
        <h2 className="hc-large-bold">Failed payouts</h2>
        <div className="hc-support-record">
          <span className="hc-support-record__icon">
            <Icon name={s.retried ? 'check' : 'caution'} size={20} />
          </span>
          <span className="hc-support-record__text">
            <span className="hc-medium-semibold">
              {FAILED_PAYOUT.pro} · {money(FAILED_PAYOUT.amount)}
            </span>
            <span className="hc-small hc-muted">{s.retried ? 'Retried just now · arrives in 1–2 business days' : FAILED_PAYOUT.line}</span>
          </span>
        </div>
        <div className="hc-support-actions">
          <Button
            variant="secondary"
            disabled={s.retried}
            onClick={() => {
              retryPayout();
              setNote(`Payout ${FAILED_PAYOUT.id} sent again: ${money(FAILED_PAYOUT.amount)} to ${FAILED_PAYOUT.pro}.`);
            }}
          >
            {s.retried ? 'Retried' : 'Retry payout'}
          </Button>
        </div>
      </Card>
    </AdminPage>
  );
}

type Form = { option: '' | 'release' | 'extend'; until: string; reason: string };
const blank: Form = { option: '', until: '', reason: '' };
const ADMIN_TODAY = new Date(2026, 10, 18);

function JobOverrides({ p, payouts }: { p: PayoutNow; payouts: PayoutNow[] }) {
  const [params] = useSearchParams();
  const crumb = useAdminCrumb(`Job ${p.id}`);
  const [form, setForm] = useState<Form>(blank);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const from = params.get('from');
  const done = p.releasedNow;

  useDemoActions(
    done
      ? []
      : [
          {
            label: 'Admin Demo',
            onClick: () => {
              const option = p.demo.option === 'release' && !p.blocked ? 'release' : 'extend';
              setForm({ option, until: option === 'extend' ? p.demo.until || '2026-12-18' : '', reason: p.demo.reason });
              setConfirming(false);
            },
          },
        ],
  );

  const untilOk = form.until > '2026-11-18';
  const ready = form.reason.trim() && (form.option === 'release' || (form.option === 'extend' && untilOk));
  const apply = () => {
    if (form.option === 'release') {
      releasePayout(p, form.reason.trim());
      setNote(`Released ${money(p.heldNow)} to ${p.pro}. Logged to the system audit log; the ledger shows the release.`);
    } else {
      extendHold(p, form.until, form.reason.trim());
      setNote(`The hold on ${p.id} is extended to ${dayLabel(form.until)}. Logged to the system audit log.`);
    }
    setForm(blank);
    setConfirming(false);
  };

  const funds: [string, string][] = [
    ['Job', `${p.job} · ${p.pro} · ${p.metro}`],
    ['Job total', money(p.total)],
    [p.feeLabel, p.fee],
    ...(p.extra ?? []),
    ['Held now', money(p.heldNow)],
    ['Released', money(p.releasedTotal)],
    ['Holdback (10%)', done ? `${money(p.holdback)} · released` : `${money(p.holdback)} · releases ${p.holdbackRelease}`],
    ['Open items', p.openItem],
  ];

  return (
    <AdminPage
      active="money"
      breadcrumb={crumb}
      title={`Payout overrides · job ${p.id}`}
      subtitle={SUBTITLE}
      actions={
        <Button variant="secondary" to={adminPath('AD08', from && from !== 'payouts' ? `?from=${from}` : '')}>
          All held payouts
        </Button>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      <PausedBanner payouts={payouts} />
      <Card gap={3}>
        <div className="hc-ad08-card-head">
          <h2 className="hc-large-bold">Funds on this job</h2>
          <StatusPill label={p.status.label} tone={p.status.tone} />
        </div>
        <dl className="hc-support-kv">
          {funds.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="hc-small hc-muted">{p.why}</p>
      </Card>
      <Card gap={3}>
        <h2 className="hc-large-bold">
          Override
          {!done && <RequiredMark />}
        </h2>
        {done ? (
          <p className="hc-medium hc-muted">Released: nothing left to override on this job.</p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Override" className="hc-ad07-options">
              <OptionCard
                title="Release holdback early"
                description={p.blocked ?? (p.kind === 'overdue' ? 'Past its release date: pays the holdback now' : 'Pays what’s held now to the vendor')}
                selected={form.option === 'release'}
                disabled={!!p.blocked || confirming}
                onClick={() => setForm({ ...form, option: 'release' })}
              />
              <OptionCard
                title="Extend the hold"
                description={p.extendHint}
                selected={form.option === 'extend'}
                disabled={confirming}
                onClick={() => setForm({ ...form, option: 'extend' })}
              />
            </div>
            {form.option === 'extend' && (
              <DatePicker
                label="Until" required
                value={form.until}
                onValueChange={(v) => setForm({ ...form, until: v })}
                today={ADMIN_TODAY}
                error={form.until && !untilOk ? 'A day after today' : undefined}
                disabled={confirming}
              />
            )}
            <Input label="Reason" required value={form.reason} onValueChange={(v) => setForm({ ...form, reason: v })} disabled={confirming} />
            {confirming ? (
              <ConfirmStep
                title={
                  form.option === 'release'
                    ? `Release ${money(p.heldNow)} to ${p.pro} now?`
                    : `Keep ${money(p.heldNow)} on ${p.id} held until ${dayLabel(form.until)}?`
                }
                confirmLabel={form.option === 'release' ? 'Release' : 'Extend the hold'}
                onConfirm={apply}
                onCancel={() => setConfirming(false)}
              >
                {form.reason.trim()}
              </ConfirmStep>
            ) : (
              <Button className="hc-support__start" disabled={!ready} onClick={() => setConfirming(true)}>
                Save override
              </Button>
            )}
          </>
        )}
        <p className="hc-small hc-muted">
          Logged to the system audit log. Instant payout applies to released funds only, never the holdback.
        </p>
      </Card>
    </AdminPage>
  );
}
