import { Fragment, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { useSupportState } from '../support/_support-data';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { setModerationMark, useModerationMarks } from './_moderation-data';
import './AD26-fraud-queue.css';

type Fact = [string, string];

type FraudCase = {
  id: string;
  title: string;
  /** The muted line under the title: who it is */
  who: string;
  signals: string;
  risk: number;
  status: 'New' | 'Under review' | 'Proposal sent';
  facts: Fact[];
  /** A recommendation cluster: discount it or count it (Figma 299:62837) */
  cluster?: boolean;
  /** The accounts this one is linked to (Linked accounts opens them under the facts) */
  linked?: { name: string; meta: string }[];
};

const CASES: FraudCase[] = [
  {
    id: 'rc-0142',
    title: 'RC-0142 · Saguaro Spark Electric',
    who: 'Vendor · Phoenix · recommendations',
    signals: 'Recommendation cluster',
    risk: 88,
    status: 'New',
    cluster: true,
    facts: [
      ['Signals', '6 recommendations in 48 h, 5 from new accounts'],
      ['Linked accounts', '5 · one device network, no verified home'],
      ['Hold', 'Not counted toward Reputation until the review closes'],
    ],
    linked: [
      { name: 'Homeowner · Phoenix', meta: 'Joined Dec 11 · no verified home · 1 recommendation' },
      { name: 'Homeowner · Phoenix', meta: 'Joined Dec 11 · no verified home · 1 recommendation' },
      { name: 'Homeowner · Mesa', meta: 'Joined Dec 12 · no verified home · 1 recommendation' },
      { name: 'Homeowner · Tempe', meta: 'Joined Dec 12 · no verified home · 1 recommendation' },
      { name: 'Homeowner · Phoenix', meta: 'Joined Dec 12 · no verified home · 1 recommendation' },
    ],
  },
  {
    id: 'vendor-phx',
    title: 'Vendor · Phoenix',
    who: 'Saguaro Handyman Co.',
    signals: 'Off-platform ×2',
    risk: 82,
    status: 'Proposal sent',
    facts: [
      ['Signals', '2 off-platform jobs, Oct and Nov'],
      ['Linked accounts', 'None'],
      ['History', '1 warning (Oct 12)'],
    ],
  },
  {
    id: 'homeowner',
    title: 'Homeowner',
    who: 'Tucson · member since 2025',
    signals: '5 disputes in 60 days',
    risk: 71,
    status: 'Under review',
    facts: [
      ['Signals', '5 disputes in 60 days, 4 ruled for the vendor'],
      ['Linked accounts', 'None'],
      ['History', 'No warnings'],
    ],
  },
  {
    id: 'two-vendors',
    title: 'Two vendor accounts',
    who: 'Desert Bloom Pools · Bloom Pool Care',
    signals: 'Shared EIN',
    risk: 90,
    status: 'New',
    facts: [
      ['Signals', 'One EIN and one payout account on two vendor accounts'],
      ['Linked accounts', '2 · same EIN and bank account'],
      ['History', 'Second account opened Nov 28, after a 30-day suspension'],
    ],
    linked: [
      { name: 'Desert Bloom Pools', meta: 'Vendor · Phoenix · suspended Oct 29 – Nov 28' },
      { name: 'Bloom Pool Care', meta: 'Vendor · Phoenix · joined Nov 28 · 3 jobs booked' },
    ],
  },
  {
    id: 'cards',
    title: 'Homeowner · Phoenix',
    who: 'Joined Dec 13',
    signals: '4 cards declined',
    risk: 64,
    status: 'New',
    facts: [
      ['Signals', '4 different cards declined in one day'],
      ['Linked accounts', 'None'],
      ['History', 'No jobs yet'],
    ],
  },
  {
    id: 'license',
    title: 'Vendor · Tucson',
    who: 'Old Pueblo Roofing',
    signals: 'License mismatch',
    risk: 77,
    status: 'Under review',
    facts: [
      ['Signals', 'ROC license number belongs to another business'],
      ['Linked accounts', 'None'],
      ['History', 'Verified Sep 3 · 14 jobs'],
    ],
  },
  {
    id: 'review-swap',
    title: 'Vendor · Phoenix',
    who: 'Camelback Cooling',
    signals: 'Review swap',
    risk: 69,
    status: 'New',
    facts: [
      ['Signals', '4 five-star reviews from homeowners who are also vendors'],
      ['Linked accounts', '3 · vendors reviewing each other'],
      ['History', 'No warnings'],
    ],
    linked: [
      { name: 'Sonoran Sparky Electric', meta: 'Vendor · Phoenix · left 2 reviews' },
      { name: 'Valley Drain Pros', meta: 'Vendor · Phoenix · left 1 review' },
      { name: 'Copper State Plumbing', meta: 'Vendor · Mesa · left 1 review' },
    ],
  },
  {
    id: 'chargebacks',
    title: 'Homeowner · Tucson',
    who: 'Member since Jun',
    signals: 'Chargebacks ×2',
    risk: 66,
    status: 'Under review',
    facts: [
      ['Signals', '2 chargebacks after signing off the work'],
      ['Linked accounts', 'None'],
      ['History', '7 jobs · 1 dispute'],
    ],
  },
  {
    id: 'tenant',
    title: 'Tenant · Phoenix',
    who: 'Roosevelt St rental',
    signals: 'Urgent requests ×9',
    risk: 58,
    status: 'New',
    facts: [
      ['Signals', '9 urgent repair requests in 7 days, 6 cancelled on arrival'],
      ['Linked accounts', 'None'],
      ['History', 'Landlord asked for a review'],
    ],
  },
];

type Report = { id: string; title: string; about: string; age: string; facts: Fact[] };
const REPORTS: Report[] = [
  {
    id: 'threat',
    title: 'Threatening message to a pro',
    about: 'Homeowner · Phoenix',
    age: '2 h',
    facts: [
      ['Reported by', 'Valley Drain Pros'],
      ['What happened', 'Threatened to “find where you live” after a quote'],
      ['History', 'No earlier reports'],
    ],
  },
  {
    id: 'cash',
    title: 'Pro asked to be paid in cash',
    about: 'Vendor · Tucson',
    age: '1 d',
    facts: [
      ['Reported by', 'Homeowner · Tucson'],
      ['What happened', 'Asked to settle the balance in cash, off the app'],
      ['History', '1 earlier report (Sep)'],
    ],
  },
  {
    id: 'photos',
    title: 'Profile photos of another company’s work',
    about: 'Vendor · Phoenix',
    age: '3 d',
    facts: [
      ['Reported by', 'Copper State Plumbing'],
      ['What happened', 'Gallery shows jobs another pro did'],
      ['History', 'No earlier reports'],
    ],
  },
];

/** Cases whose account is one of the people in AD02 open that person in View as user (AD27). */
const VIEW_AS: Record<string, string> = { 'vendor-phx': 'saguaro-handyman' };

const RULES: { id: string; name: string; trigger: string; adds: string }[] = [
  { id: 'off-platform', name: 'Off-platform payment', trigger: 'Payment outside the app in messages or reviews', adds: '+30' },
  { id: 'shared-identity', name: 'Shared identity', trigger: 'Same EIN, bank account or device on two accounts', adds: '+40' },
  { id: 'dispute-rate', name: 'Dispute rate', trigger: '3 or more disputes in 60 days', adds: '+20' },
  { id: 'cluster', name: 'Recommendation cluster', trigger: '5 or more recommendations in 48 h from new accounts', adds: '+35' },
  { id: 'cards', name: 'Card testing', trigger: '3 or more declined cards in a day', adds: '+25' },
];

/** What a closed case shows instead of its status */
const OUTCOMES: Record<string, { label: string; tone: StatusTone; note: string }> = {
  confirmed: { label: 'Removed', tone: 'danger', note: 'Proposal confirmed' },
  suspended: { label: 'Suspended · 30 days', tone: 'danger', note: 'Changed to a 30-day suspension in User management' },
  declined: { label: 'Proposal declined', tone: 'neutral', note: 'Back to trust and safety' },
  'no-action': { label: 'No action', tone: 'success', note: 'Closed with no action' },
  discounted: { label: 'Discounted', tone: 'neutral', note: 'Cluster discounted' },
  counted: { label: 'Counted', tone: 'success', note: 'Not fraud: counted' },
};

const riskTone = (risk: number): StatusTone => (risk >= 80 ? 'danger' : risk >= 60 ? 'warning' : 'neutral');
const statusTone = (s: FraudCase['status']): StatusTone => (s === 'New' ? 'info' : 'warning');

type View = 'cases' | 'reports' | 'rules';

/**
 * AD26 Fraud queue — Figma web 215:765 (J4 Admin, AW13) with the branch 299:62837 "Recommendation cluster case".
 * Signals, risk scores and linked accounts: trust and safety proposes, an admin confirms. Nav: People, as Figma
 * highlights.
 * Review change (redesign for the ~726px content column): Figma draws the case table with the open case in a 440px
 * card beside it. Here the case opens under its own row (its facts in three columns, then its buttons), so the table
 * keeps the column's full width; the case's name moves to a muted line under the Case cell (Figma: "Vendor · Phoenix"
 * alone).
 * Review change: Figma counts "Cases · 9" and draws three cases (four on the cluster branch); five more cases fill the
 * queue so the count is real. The chips count the open cases and reports, so they go down as you close them.
 * Review change: RC-0142, the recommendation cluster from the branch frame, is one of the nine, newest first. The page
 * opens on Vendor · Phoenix as the default frame does; ?state=cluster (or ?case=rc-0142) opens the cluster case.
 * Review change (actions, Figma draws the buttons only):
 * - Open proposal shows trust and safety's proposal under the facts (SS21's fields: action, reason, evidence; the
 *   action sent from SS21 if there is one) with Confirm and Decline. Confirm removes the vendor; Decline sends it back.
 * - No action closes the case. View as user opens AD27 (?from=fraud).
 * - Discount the cluster / Not fraud: count them close the cluster case and say what happens to the recommendations
 *   (the Hold line). Linked accounts lists the linked accounts under the facts (Figma: a button, no destination); the
 *   other cases with linked accounts get the same button.
 * - Every closed case keeps its row with the outcome in Status and an Undo, so nothing disappears by mistake.
 * Review change: Abuse reports · 3 and Rules have no frames: Abuse reports is a table like Cases (report, about, age)
 * with Warn the account and Dismiss; Rules lists the scoring rules, each with an on/off switch.
 * Review change: the Empty, Loading and Error frames keep the case card beside an empty table; here the table area alone
 * shows the state (?state=empty / loading / error), and Try again reloads the queue.
 */
export default function FraudQueue(_: ScreenProps) {
  const [params] = useSearchParams();
  const { screenState, setScreenState } = usePrototype();
  const marks = useModerationMarks();
  const support = useSupportState();
  const [view, setView] = useState<View>('cases');
  const asked = params.get('case') ?? (params.get('state') === 'cluster' ? 'rc-0142' : null);
  const [open, setOpen] = useState<string | null>(CASES.some((c) => c.id === asked) ? asked : 'vendor-phx');
  const [openReport, setOpenReport] = useState<string | null>(REPORTS[0].id);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [linkedOpen, setLinkedOpen] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const empty = screenState === 'empty';
  const cases = empty ? [] : CASES;
  const reports = empty ? [] : REPORTS;
  const outcome = (c: FraudCase) => marks[`fraud:${c.id}`];
  const openCases = cases.filter((c) => !outcome(c)).length;
  const openReports = reports.filter((r) => !marks[`abuse:${r.id}`]).length;
  // The proposal trust and safety sent from SS21 (Support), else the one Figma's SS21 Support Demo sends
  const proposed = support.marks['proposal:saguaro'] ?? 'Remove from the network';
  const proposedReason = support.marks['proposal-reason:saguaro'] ?? 'Repeat off-platform payment';

  const decide = (c: FraudCase, key: keyof typeof OUTCOMES, message: string) => {
    setModerationMark(`fraud:${c.id}`, key);
    setProposalOpen(false);
    setLinkedOpen(null);
    setNote(message);
  };
  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    setProposalOpen(false);
    setLinkedOpen(null);
  };

  const status = (c: FraudCase) => {
    const o = outcome(c);
    if (o) {
      const out = OUTCOMES[o];
      return <StatusPill label={o === 'confirmed' ? removedLabel(proposed) : out.label} tone={out.tone} />;
    }
    return <StatusPill label={c.status} tone={statusTone(c.status)} />;
  };

  const casesTable = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad26-table">
        <thead>
          <tr>
            <th scope="col">Case</th>
            <th scope="col">Signals</th>
            <th scope="col">Risk</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => {
            const expanded = c.id === open;
            const o = outcome(c);
            const facts: Fact[] = c.cluster && o ? c.facts.map(([k, v]) => [k, k === 'Hold' ? holdAfter(o) : v]) : c.facts;
            return (
              <Fragment key={c.id}>
                <tr className={[expanded ? 'is-current' : '', o ? 'hc-ad26-closed' : ''].filter(Boolean).join(' ') || undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-admin-cell hc-ad26-case"
                      aria-expanded={expanded}
                      aria-controls={`hc-ad26-${c.id}`}
                      onClick={() => toggle(c.id)}
                    >
                      <span>{c.title}</span>
                      <span className="hc-small hc-muted">{c.who}</span>
                    </button>
                  </th>
                  <td>{c.signals}</td>
                  <td>
                    <StatusPill label={String(c.risk)} tone={riskTone(c.risk)} />
                  </td>
                  <td className="hc-admin-nowrap">{status(c)}</td>
                </tr>
                {expanded && (
                  <tr id={`hc-ad26-${c.id}`} className="hc-ad26-detail is-current">
                    <td colSpan={4}>
                      <div className="hc-ad26-detail__body">
                        <dl className="hc-ad26-facts">
                          {facts.map(([k, v]) => (
                            <div key={k}>
                              <dt className="hc-small hc-muted">{k}</dt>
                              <dd className="hc-medium-semibold">{v}</dd>
                            </div>
                          ))}
                        </dl>

                        {c.status === 'Proposal sent' && proposalOpen && !o && (
                          <div className="hc-ad26-panel">
                            <h3 className="hc-medium-semibold">Proposal from trust and safety</h3>
                            <dl className="hc-ad26-facts">
                              {(
                                [
                                  ['Action', proposed],
                                  ['Reason', proposedReason],
                                  ['Evidence', 'Homeowner messages and payment screenshots'],
                                  ['Booked jobs', '2 · agent reassigns'],
                                  ['Held funds', 'Paid for completed work unless disputed'],
                                  ['Conversion fee', '$18 (booking fee at plan rate)'],
                                ] as Fact[]
                              ).map(([k, v]) => (
                                <div key={k}>
                                  <dt className="hc-small hc-muted">{k}</dt>
                                  <dd className="hc-medium-semibold">{v}</dd>
                                </div>
                              ))}
                            </dl>
                            <div className="hc-support-actions">
                              <Button size="small" variant="destructive" onClick={() => decide(c, 'confirmed', `Confirmed for ${c.who}: ${proposed.toLowerCase()}. The vendor is told and their booked jobs are reassigned.`)}>
                                Confirm
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => decide(c, 'declined', `Declined the proposal (${c.who}). It goes back to trust and safety.`)}>
                                Decline
                              </Button>
                            </div>
                          </div>
                        )}

                        {c.linked && linkedOpen === c.id && (
                          <div className="hc-ad26-panel">
                            <h3 className="hc-medium-semibold">Linked accounts · {c.linked.length}</h3>
                            <ul className="hc-ad26-linked">
                              {c.linked.map((l, i) => (
                                <li key={i} className="hc-admin-cell">
                                  <span className="hc-medium">{l.name}</span>
                                  <span className="hc-small hc-muted">{l.meta}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {o ? (
                          <div className="hc-ad26-done">
                            <p className="hc-small hc-muted">{OUTCOMES[o].note}. The case is closed.</p>
                            <Button size="small" variant="secondary" onClick={() => setModerationMark(`fraud:${c.id}`, null)}>
                              Undo
                            </Button>
                          </div>
                        ) : (
                          <div className="hc-support-actions">
                            {c.cluster ? (
                              <>
                                <Button size="small" onClick={() => decide(c, 'discounted', `Discounted the cluster on ${c.title}: the 6 recommendations won’t count toward Reputation.`)}>
                                  Discount the cluster
                                </Button>
                                <Button size="small" variant="secondary" onClick={() => decide(c, 'counted', `Not fraud: the recommendations for ${c.title} now count toward Reputation.`)}>
                                  Not fraud: count them
                                </Button>
                              </>
                            ) : (
                              <>
                                {c.status === 'Proposal sent' && (
                                  <Button size="small" aria-expanded={proposalOpen} onClick={() => setProposalOpen(!proposalOpen)}>
                                    {proposalOpen ? 'Hide proposal' : 'Open proposal'}
                                  </Button>
                                )}
                                <Button size="small" variant="secondary" to={adminPath('AD27', VIEW_AS[c.id] ? `?user=${VIEW_AS[c.id]}&from=fraud` : '?from=fraud')}>
                                  View as user
                                </Button>
                              </>
                            )}
                            {c.linked && (
                              <Button size="small" variant="secondary" aria-expanded={linkedOpen === c.id} onClick={() => setLinkedOpen(linkedOpen === c.id ? null : c.id)}>
                                Linked accounts
                              </Button>
                            )}
                            {!c.cluster && (
                              <Button size="small" variant="secondary" onClick={() => decide(c, 'no-action', `Closed ${c.title} (${c.who}) with no action.`)}>
                                No action
                              </Button>
                            )}
                          </div>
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
  );

  const reportsTable = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad26-table">
        <thead>
          <tr>
            <th scope="col">Report</th>
            <th scope="col">About</th>
            <th scope="col">Age</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((r) => {
            const expanded = r.id === openReport;
            const o = marks[`abuse:${r.id}`];
            return (
              <Fragment key={r.id}>
                <tr className={[expanded ? 'is-current' : '', o ? 'hc-ad26-closed' : ''].filter(Boolean).join(' ') || undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-ad26-case"
                      aria-expanded={expanded}
                      aria-controls={`hc-ad26-r-${r.id}`}
                      onClick={() => setOpenReport(expanded ? null : r.id)}
                    >
                      {r.title}
                    </button>
                  </th>
                  <td>{r.about}</td>
                  <td className="hc-admin-nowrap">{r.age}</td>
                  <td className="hc-admin-nowrap">
                    {o ? <StatusPill label={o === 'warned' ? 'Warned' : 'Dismissed'} tone={o === 'warned' ? 'warning' : 'neutral'} /> : <StatusPill label="New" tone="info" />}
                  </td>
                </tr>
                {expanded && (
                  <tr id={`hc-ad26-r-${r.id}`} className="hc-ad26-detail is-current">
                    <td colSpan={4}>
                      <div className="hc-ad26-detail__body">
                        <dl className="hc-ad26-facts">
                          {r.facts.map(([k, v]) => (
                            <div key={k}>
                              <dt className="hc-small hc-muted">{k}</dt>
                              <dd className="hc-medium-semibold">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        {o ? (
                          <div className="hc-ad26-done">
                            <p className="hc-small hc-muted">{o === 'warned' ? 'Written warning sent.' : 'Dismissed.'} The report is closed.</p>
                            <Button size="small" variant="secondary" onClick={() => setModerationMark(`abuse:${r.id}`, null)}>
                              Undo
                            </Button>
                          </div>
                        ) : (
                          <div className="hc-support-actions">
                            <Button
                              size="small"
                              onClick={() => {
                                setModerationMark(`abuse:${r.id}`, 'warned');
                                setNote(`Sent a written warning to ${r.about}: ${r.title.toLowerCase()}.`);
                              }}
                            >
                              Warn the account
                            </Button>
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={() => {
                                setModerationMark(`abuse:${r.id}`, 'dismissed');
                                setNote(`Dismissed the report: ${r.title.toLowerCase()}.`);
                              }}
                            >
                              Dismiss
                            </Button>
                            <Button size="small" variant="secondary" to={adminPath('AD27', '?from=fraud')}>
                              View as user
                            </Button>
                          </div>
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
  );

  const rulesTable = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad26-table">
        <thead>
          <tr>
            <th scope="col">Rule</th>
            <th scope="col">Risk</th>
            <th scope="col">On</th>
          </tr>
        </thead>
        <tbody>
          {RULES.map((r) => {
            const on = marks[`rule:${r.id}`] !== 'off';
            return (
              <tr key={r.id}>
                <th scope="row">
                  <span className="hc-admin-cell">
                    <span>{r.name}</span>
                    <span className="hc-small hc-muted">{r.trigger}</span>
                  </span>
                </th>
                <td className="hc-admin-nowrap">{r.adds}</td>
                <td>
                  <Switch
                    aria-label={`${r.name} rule`}
                    checked={on}
                    onCheckedChange={(v) => {
                      setModerationMark(`rule:${r.id}`, v ? null : 'off');
                      setNote(`${r.name} rule turned ${v ? 'on' : 'off'}.`);
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const body = () => {
    if (screenState === 'loading')
      return (
        <div className="hc-support__stack" aria-busy>
          <SkeletonCard avatar={false} label="Loading the fraud queue" />
          <SkeletonCard avatar={false} label="Loading the fraud queue" />
          <SkeletonCard avatar={false} label="Loading the fraud queue" />
        </div>
      );
    if (screenState === 'error')
      return (
        <StateBlock
          kind="error"
          title="Couldn’t load the fraud queue"
          body="Check your connection and try again. Nothing was lost."
          onAction={() => setScreenState('default')}
        />
      );
    if (view === 'rules') return rulesTable;
    if (view === 'reports')
      return reports.length ? reportsTable : <StateBlock title="No abuse reports" body="Reports from homeowners and pros show up here." />;
    return cases.length ? casesTable : <StateBlock title="No fraud flags" body="Flagged accounts and jobs show up here." />;
  };

  return (
    <AdminPage
      active="people"
      breadcrumb={useAdminCrumb('Fraud queue')}
      title="Fraud queue"
      subtitle="Signals, risk scores and linked accounts · trust and safety proposes, admin confirms"
    >
      <ChipGroup aria-label="Fraud queue view">
        <Chip selected={view === 'cases'} onClick={() => setView('cases')}>
          Cases · {openCases}
        </Chip>
        <Chip selected={view === 'reports'} onClick={() => setView('reports')}>
          Abuse reports · {openReports}
        </Chip>
        <Chip selected={view === 'rules'} onClick={() => setView('rules')}>
          Rules
        </Chip>
      </ChipGroup>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      {body()}
    </AdminPage>
  );
}

/** "Remove from the network" → Removed; "Suspend for 30 days" → Suspended; "Written warning" → Warned */
function removedLabel(action: string) {
  if (action.startsWith('Suspend')) return 'Suspended';
  if (action.startsWith('Written')) return 'Warned';
  return 'Removed';
}

/** The cluster's Hold line once the case is closed */
function holdAfter(outcome: string) {
  return outcome === 'discounted' ? 'Discounted: never counted toward Reputation' : 'Counted toward Reputation';
}
