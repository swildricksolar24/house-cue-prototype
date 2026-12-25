import { Fragment, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { SupportPage, supportPath, useCrumb } from './_console';
import './SS10-refund-and-credit-tool.css';
import { setMark, useSupportState } from './_support-data';

type Req = {
  id: string;
  title: string;
  amount: string;
  by: string;
  route: 'Senior' | 'Finance';
  hold: string;
  details: [string, string][];
};

const REQUESTS: Req[] = [
  {
    id: 'r1',
    title: 'Trip fee, cancelled visit',
    amount: '$49',
    by: 'Agent',
    route: 'Senior',
    hold: 'Captured',
    details: [
      ['Account', 'Homeowner'],
      ['Charge', 'CH-88120 · captured'],
      ['Reason', 'Cancelled 30 h ahead (free window)'],
      ['Vendor paid?', 'No · no clawback needed'],
    ],
  },
  {
    id: 'r2',
    title: 'Credit refund · search ended with no quotes',
    amount: '10 credits',
    by: 'Agent',
    route: 'Senior',
    hold: '—',
    details: [
      ['Account', 'Homeowner'],
      ['Reason', 'Agent search ended with no quotes'],
      ['Vendor paid?', 'No vendor'],
    ],
  },
  {
    id: 'r3',
    title: 'Partial refund, AC repair',
    amount: '$420',
    by: 'Senior',
    route: 'Finance',
    hold: 'Held · void instead',
    details: [
      ['Account', 'Homeowner'],
      ['Job', 'J-20722 · AC repair'],
      ['Reason', 'Second visit didn’t fix the fault'],
      ['Vendor paid?', 'No · funds still held, so void instead'],
    ],
  },
  {
    id: 'r4',
    title: 'Goodwill credit',
    amount: '$25',
    by: 'Agent',
    route: 'Senior',
    hold: '—',
    details: [
      ['Account', 'Homeowner'],
      ['Reason', 'Pro arrived 2 hours late'],
      ['Vendor paid?', 'Yes · no clawback'],
    ],
  },
];

const CHARGEBACKS: { id: string; what: string; amount: string; due: string; status: string; tone: StatusTone }[] = [
  { id: 'CB-102', what: 'Drain job · Ironwood Plumbing', amount: '$215', due: 'Nov 20', status: 'Evidence uploaded', tone: 'success' },
  { id: 'CB-2231', what: 'Membership (no vendor)', amount: '$4.99', due: 'Nov 14', status: 'Finance submits', tone: 'warning' },
  { id: 'CB-118', what: 'AC repair · Zephyrline HVAC', amount: '$189', due: 'Nov 26', status: 'Waiting on vendor', tone: 'neutral' },
];

const TYPES = ['Refund', 'Credit refund', 'Goodwill credit'];
const FOR = ['#48213 · Refund for cancelled visit', '#48199 · Agent booked wrong slot', '#48185 · Membership charged twice'];
const SENIOR_LIMIT = 250;

/**
 * SS10 Refund and credit tool — Figma web 214:3683 (J3 Support, SW4, SW5). Agents request; seniors (you) approve up to
 * $250; finance above; any admin above the finance limit.
 * Review change (redesign, for the 1024px area): tiles count what's waiting (on you, above your limit, chargebacks);
 * then two tabs, Approvals and Chargebacks (Figma: three chips, Request · Approvals · Chargebacks).
 * - Approvals: a table with the reason under each request. A row opens under itself with the details and Approve or
 *   Reject (Figma: a side panel). A request routed to finance can't be approved here: Escalate opens the Escalations
 *   queue (Figma branch "Refund over limit"). Nobody approves their own request: the trip fee on #48213 shows "You"
 *   when you requested it on Ticket detail.
 * - New request (the header button, or ?tab=request): the form in a card above the tabs (blank; Support Demo fills it).
 *   Sent, it joins Approvals as yours.
 * - Chargebacks (Figma branch "Chargeback tab"): finance's note, then the open chargebacks (Figma repeats the approvals
 *   table under the note); the tab counts them (Figma: Chargebacks · 2 over "3 open").
 */
export default function RefundAndCreditTool(_: ScreenProps) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const state = useSupportState();
  const [tab, setTab] = useState<'approvals' | 'chargebacks'>(params.get('tab') === 'chargebacks' ? 'chargebacks' : 'approvals');
  const [composing, setComposing] = useState(params.get('tab') === 'request');
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [note, setNote] = useState<string | null>(null);
  const [form, setForm] = useState({ type: '', for: '', amount: '', reason: '' });

  const mine: Req[] = JSON.parse(state.marks['refund-requests'] ?? '[]');
  const all = [...mine, ...REQUESTS].map((r) => (r.id === 'r1' && state.refunds.includes('48213') ? { ...r, by: 'You' } : r));
  const rows = all.filter((r) => !state.marks[`refund:${r.id}`]);
  // The first request starts open, so the table shows what a row holds; closing it leaves all closed
  const openId = open === undefined ? rows[0]?.id : open;
  const onYou = rows.filter((r) => r.route === 'Senior' && r.by !== 'You').length;
  const toFinance = rows.filter((r) => r.route === 'Finance').length;
  const amountNum = Number(form.amount.replace(/[^\d.]/g, ''));
  const ready = form.type && form.for && amountNum > 0 && form.reason.trim();

  useDemoActions(
    composing
      ? [{ label: 'Support Demo', onClick: () => setForm({ type: 'Goodwill credit', for: FOR[1], amount: '$20', reason: 'Booked the wrong slot; rebooked for Friday' }) }]
      : [],
  );

  const decide = (r: Req, decision: 'approved' | 'rejected') => {
    setMark(`refund:${r.id}`, decision);
    setNote(`${decision === 'approved' ? 'Approved' : 'Rejected'}: ${r.title} · ${r.amount}.`);
    setOpen(null);
  };
  const cancelForm = () => {
    setComposing(false);
    setForm({ type: '', for: '', amount: '', reason: '' });
  };

  return (
    <SupportPage
      active="money"
      breadcrumb={useCrumb('Refund and credit tool')}
      title="Refunds and credits"
      subtitle="Agents request · seniors approve up to $250 · finance above · any admin above the finance limit"
      actions={
        <Button onClick={() => setComposing(true)} disabled={composing}>
          New request
        </Button>
      }
    >
      <div className="hc-support__grid3">
        <StatTile label="Waiting on you" value={onYou} meta={`Up to $${SENIOR_LIMIT}`} />
        <StatTile label="Above your limit" value={toFinance} meta="Finance approves" />
        <StatTile label="Chargebacks open" value={CHARGEBACKS.length} meta="Finance owns them" />
      </div>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      {composing && (
        <Card gap={4}>
          <h2 className="hc-large-bold">New request</h2>
          <div className="hc-support__grid2">
            <Select label="Type" required value={form.type} onValueChange={(v) => setForm({ ...form, type: v })} options={TYPES.map((v) => ({ value: v, label: v }))} />
            <Select label="Ticket" required value={form.for} onValueChange={(v) => setForm({ ...form, for: v })} options={FOR.map((v) => ({ value: v, label: v }))} />
            <Input label="Amount" required value={form.amount} onValueChange={(v) => setForm({ ...form, amount: v })} helper={`Seniors approve up to $${SENIOR_LIMIT}; finance above`} />
            <Input label="Reason" required value={form.reason} onValueChange={(v) => setForm({ ...form, reason: v })} />
          </div>
          <div className="hc-support-actions">
            <Button
              disabled={!ready}
              onClick={() => {
                const req: Req = {
                  id: `n${mine.length + 1}`,
                  title: `${form.type} · ${form.for.split(' · ')[0]}`,
                  amount: `$${amountNum}`,
                  by: 'You',
                  route: amountNum > SENIOR_LIMIT ? 'Finance' : 'Senior',
                  hold: '—',
                  details: [
                    ['Ticket', form.for],
                    ['Reason', form.reason.trim()],
                  ],
                };
                setMark('refund-requests', JSON.stringify([req, ...mine]));
                cancelForm();
                setNote(`Request sent for approval: ${req.title} · ${req.amount}.`);
                setOpen(req.id);
                setTab('approvals');
              }}
            >
              Send for approval
            </Button>
            <Button variant="secondary" onClick={cancelForm}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      <div className="hc-support-tabs" role="tablist" aria-label="Money">
        {(['approvals', 'chargebacks'] as const).map((t) => (
          <button
            key={t}
            id={`hc-ss10-tab-${t}`}
            type="button"
            role="tab"
            className="hc-support-tabs__tab hc-focus-ring"
            aria-selected={tab === t}
            aria-controls="hc-ss10-panel"
            onClick={() => setTab(t)}
          >
            {t === 'approvals' ? `Approvals · ${rows.length}` : `Chargebacks · ${CHARGEBACKS.length}`}
          </button>
        ))}
      </div>

      <div id="hc-ss10-panel" role="tabpanel" aria-labelledby={`hc-ss10-tab-${tab}`} className="hc-support__stack">
        {tab === 'approvals' && (
          <div className="hc-support-table-wrap">
            <table className="hc-support-table hc-ss10-table">
              <thead>
                <tr>
                  <th scope="col">Request</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Requested by</th>
                  <th scope="col">Route</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const expanded = r.id === openId;
                  const own = r.by === 'You';
                  const reason = r.details.find(([k]) => k === 'Reason')?.[1];
                  return (
                    <Fragment key={r.id}>
                      <tr className={expanded ? 'is-current' : undefined}>
                        <th scope="row">
                          <button
                            type="button"
                            className="hc-support-table__link hc-support-table__select hc-ss10-req"
                            aria-expanded={expanded}
                            aria-controls={`hc-ss10-${r.id}`}
                            onClick={() => setOpen(expanded ? null : r.id)}
                          >
                            <span>{r.title}</span>
                            {reason && <span className="hc-small hc-muted">{reason}</span>}
                          </button>
                        </th>
                        <td>{r.amount}</td>
                        <td>{r.by}</td>
                        <td>
                          <StatusPill label={r.route} tone={r.route === 'Finance' ? 'warning' : 'info'} />
                        </td>
                      </tr>
                      {expanded && (
                        <tr id={`hc-ss10-${r.id}`} className="hc-ss10-detail is-current">
                          <td colSpan={4}>
                            <div className="hc-ss10-detail__body">
                              <dl className="hc-ss10-detail__facts">
                                {[...r.details.filter(([k]) => k !== 'Reason'), ['Hold', r.hold] as [string, string]].map(([k, v]) => (
                                  <div key={k}>
                                    <dt className="hc-small hc-muted">{k}</dt>
                                    <dd className="hc-medium">{v}</dd>
                                  </div>
                                ))}
                              </dl>
                              <div className="hc-ss10-detail__act">
                                <div className="hc-support-actions">
                                  {r.route === 'Finance' ? (
                                    <Button size="small" onClick={() => navigate(supportPath('SS15', '?tab=admin&from=refunds'))}>
                                      Escalate
                                    </Button>
                                  ) : (
                                    <Button size="small" disabled={own} onClick={() => decide(r, 'approved')}>
                                      Approve
                                    </Button>
                                  )}
                                  <Button size="small" variant="secondary" disabled={own} onClick={() => decide(r, 'rejected')}>
                                    Reject
                                  </Button>
                                </div>
                                <p className="hc-small hc-muted">
                                  {own
                                    ? 'Your own request: another senior approves it.'
                                    : r.route === 'Finance'
                                      ? `Above $${SENIOR_LIMIT}: finance approves.`
                                      : 'Blocked while a dispute or chargeback is open.'}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {!rows.length && (
                  <tr>
                    <td colSpan={4} className="hc-muted">
                      Nothing waiting for approval.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'chargebacks' && (
          <>
            <Banner tone="info" title={`Chargebacks · ${CHARGEBACKS.length} open`}>
              Finance owns chargebacks. Evidence for CB-2231 (membership, no vendor) is due Nov 14. Repeat filers go to trust and
              safety; if a vendor misses the deadline, finance submits what the platform holds.
            </Banner>
            <div className="hc-support-table-wrap">
              <table className="hc-support-table hc-ss10-table">
                <thead>
                  <tr>
                    <th scope="col">Chargeback</th>
                    <th scope="col">Charge</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Evidence due</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {CHARGEBACKS.map((c) => (
                    <tr key={c.id}>
                      <th scope="row">{c.id}</th>
                      <td>{c.what}</td>
                      <td>{c.amount}</td>
                      <td>{c.due}</td>
                      <td>
                        <StatusPill label={c.status} tone={c.tone} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </SupportPage>
  );
}
