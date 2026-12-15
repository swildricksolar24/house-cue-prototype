import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { SelectRowButton, SupportPage, supportPath, ticketPath, useCrumb } from './_console';
import { ticketById, useSupportState } from './_support-data';

type Tab = 'seniors' | 'admin' | 'proposals';
type Case = {
  id: string;
  title: string;
  from: string;
  type: string;
  age: string;
  status: string;
  tone: StatusTone;
  tabs: Tab[];
  details: [string, string][];
  note?: string;
  /** The page that works the case; none for the admin console (AD02, J4): support staff can't open it */
  open?: { label: string; to: string };
};

const CASES: Case[] = [
  {
    id: 'remove',
    title: 'Remove vendor (repeat off-platform)',
    from: 'T&S',
    type: 'Removal proposal',
    age: '1 d',
    status: 'Awaiting admin',
    tone: 'warning',
    tabs: ['admin', 'proposals'],
    details: [
      ['Account', 'Vendor'],
      ['Proposed', 'Removal + conversion fee $18'],
      ['Evidence', '2 off-platform jobs, Oct and Nov'],
      ['Booked jobs', '2 · agent reassigns'],
      ['Held funds', 'Paid out unless disputed'],
    ],
    note: 'Trust and safety proposes; an admin confirms on AD02.',
  },
  {
    id: 'guardrail',
    title: 'Guardrail: overspend pattern',
    from: 'Senior',
    type: 'Agent policy',
    age: '4 h',
    status: 'Awaiting admin',
    tone: 'warning',
    tabs: ['admin'],
    details: [
      ['Pattern', '3 bookings above the spend cap this week'],
      ['Rule', 'Ask before booking above the cap'],
      ['Found in', 'Agent conversation review'],
    ],
    note: 'Admins change the guardrails and the kill switch.',
    open: { label: 'Open the review', to: supportPath('SS11', '?from=escalations') },
  },
  {
    id: 'refund-1200',
    title: 'Refund above finance limit',
    from: 'Finance',
    type: 'Refund $1,200',
    age: '2 h',
    status: 'Awaiting admin',
    tone: 'warning',
    tabs: ['admin'],
    details: [
      ['Job', 'Roof leak repair · not started'],
      ['Charged and held', '$1,200'],
      ['Route', 'Above the finance limit: any admin'],
    ],
    note: 'Any admin can approve a refund above the finance limit on the admin console.',
  },
  {
    id: 'appeal-19004',
    title: 'Appeal · job J-19004 · drain clearing',
    from: 'Homeowner',
    type: 'Dispute appeal',
    age: '1 d',
    status: 'Senior review',
    tone: 'info',
    tabs: ['seniors'],
    details: [
      ['Disputed', '$650'],
      ['Appeal fee', '$250 paid'],
      ['AI ruling', 'Partial refund of $120'],
    ],
    open: { label: 'Open the dispute', to: supportPath('SS09', '?case=J-19004&from=escalations') },
  },
  {
    id: 'warranty',
    title: 'Appeal: water heater leaking again',
    from: 'Homeowner',
    type: 'Warranty appeal',
    age: '2 d',
    status: 'Senior review',
    tone: 'info',
    tabs: ['seniors'],
    details: [
      ['Vendor', 'Copperwick Pipe Co.'],
      ['Vendor decision', 'Not covered: dropped-object damage'],
    ],
    open: { label: 'Open the claim', to: supportPath('SS17', '?from=escalations') },
  },
  {
    id: 'recovery',
    title: '#48190 · Account recovery',
    from: 'Agent',
    type: 'Identity check',
    age: '2 h',
    status: 'Senior verification',
    tone: 'info',
    tabs: ['seniors'],
    details: [
      ['Homeowner', 'Lost email and phone'],
      ['Needs', '3 of 4 details to match'],
    ],
    open: { label: 'Verify identity', to: supportPath('SS20', '?ticket=48190&from=escalations') },
  },
  {
    id: 'claim-48216',
    title: '#48216 · Claim dispute',
    from: 'Agent',
    type: 'HCV claim',
    age: '40 min',
    status: 'Senior queue',
    tone: 'info',
    tabs: ['seniors'],
    details: [
      ['Vendor', 'Zephyrline HVAC'],
      ['Claim', 'AC repair · filed Nov 17'],
    ],
    open: { label: 'Open the ticket', to: ticketPath('48216', 'escalations') },
  },
  {
    id: 'refund-49',
    title: 'Trip fee, cancelled visit · $49',
    from: 'Agent',
    type: 'Refund approval',
    age: '25 min',
    status: 'Senior approval',
    tone: 'info',
    tabs: ['seniors'],
    details: [
      ['Ticket', '#48213'],
      ['Route', 'Seniors approve up to $250'],
    ],
    open: { label: 'Open refunds', to: supportPath('SS10', '?from=escalations') },
  },
  {
    id: 'warn',
    title: 'Written warning · cash discount in a review',
    from: 'T&S',
    type: 'Warning proposal',
    age: '5 h',
    status: 'Draft',
    tone: 'neutral',
    tabs: ['proposals'],
    details: [
      ['Account', 'Vendor'],
      ['Signal', 'Review offers 10% off for cash'],
      ['Prior warnings', 'None'],
    ],
    note: 'Trust and safety proposes; an admin confirms on AD02.',
    open: { label: 'Edit the proposal', to: supportPath('SS21', '?from=escalations') },
  },
];

const TAB_LABEL: Record<Tab, string> = { seniors: 'To seniors', admin: 'To admin', proposals: 'Proposals (T&S)' };

/**
 * SS15 Escalations queue — Figma web 214:734 (J3 Support, SW11). Cases handed to a senior agent or an admin, in three
 * lists, with the selected case beside the table. Review changes:
 * - The counts on the lists count the rows (Figma: To seniors · 5 with no rows drawn); tickets you escalate on Ticket
 *   detail and proposals you send from SS21 join the lists.
 * - A case opens the page that works it (dispute, warranty claim, identity check, ticket, refunds); admin-only cases say
 *   the admin console (AD02) is for admins only, so support can't open it.
 * - Header buttons: Emergency dispatch board (SS12, whose breadcrumb is Escalations queue) and Propose an action (SS21).
 * Opened from Refunds and credits with ?tab=admin for a refund over the limit (Figma branch "Refund over limit").
 */
export default function EscalationsQueue(_: ScreenProps) {
  const [params] = useSearchParams();
  const state = useSupportState();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'admin');
  const escalated: Case[] = state.escalated.map((id) => {
    const t = ticketById(id)!;
    return {
      id: `t-${id}`,
      title: `#${id} · ${t.title}`,
      from: 'You',
      type: t.type,
      age: 'Just now',
      status: 'Senior queue',
      tone: 'info',
      tabs: ['seniors'],
      details: [
        ['Requester', t.requesterName ?? t.requester],
        ['Linked', t.linked],
      ],
      open: { label: 'Open the ticket', to: ticketPath(id, 'escalations') },
    };
  });
  const sent: Case[] = state.marks['proposal:saguaro']
    ? [
        {
          id: 'sent',
          title: `${state.marks['proposal:saguaro']} · Saguaro Handyman Co.`,
          from: 'You',
          type: 'Proposal',
          age: 'Just now',
          status: 'Awaiting admin',
          tone: 'warning',
          tabs: ['admin', 'proposals'],
          details: [
            ['Account', 'Vendor'],
            ['Reason', state.marks['proposal-reason:saguaro'] ?? ''],
          ],
          note: 'Trust and safety proposes; an admin confirms on AD02.',
        },
      ]
    : [];
  const all = [...sent, ...escalated, ...CASES];
  const rows = all.filter((c) => c.tabs.includes(tab));
  const [picked, setPicked] = useState<string | null>(null);
  const current = rows.find((c) => c.id === picked) ?? rows[0];

  return (
    <SupportPage
      active="queue"
      breadcrumb={useCrumb('Escalations queue')}
      title="Escalations"
      subtitle="Cases handed to a senior agent or an admin"
      actions={
        <>
          <Button variant="secondary" to={supportPath('SS12', '?from=escalations')}>
            Emergency board
          </Button>
          <Button variant="secondary" to={supportPath('SS21', '?from=escalations')}>
            Propose an action
          </Button>
        </>
      }
    >
      <ChipGroup>
        {(['seniors', 'admin', 'proposals'] as Tab[]).map((t) => (
          <Chip
            key={t}
            selected={tab === t}
            onClick={() => {
              setTab(t);
              setPicked(null);
            }}
          >
            {TAB_LABEL[t]} · {all.filter((c) => c.tabs.includes(t)).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support__cols">
        <div className="hc-support__col">
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Case</th>
                  <th scope="col">From</th>
                  <th scope="col">Type</th>
                  <th scope="col">Age</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className={c.id === current?.id ? 'is-current' : undefined}>
                    <th scope="row">
                      <SelectRowButton onClick={() => setPicked(c.id)}>{c.title}</SelectRowButton>
                    </th>
                    <td>{c.from}</td>
                    <td>{c.type}</td>
                    <td>{c.age}</td>
                    <td>
                      <StatusPill label={c.status} tone={c.tone} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {current && (
          <Card className="hc-support__side" gap={3}>
            <h2 className="hc-large-bold">{current.title}</h2>
            <dl className="hc-support-kv">
              {current.details.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {current.note && <p className="hc-small hc-muted">{current.note}</p>}
            {current.open ? (
              <Button to={current.open.to}>{current.open.label}</Button>
            ) : (
              <Button variant="secondary" disabled title="Admins only: support staff can’t open the admin console">
                Open in AD02
              </Button>
            )}
          </Card>
        )}
      </div>
    </SupportPage>
  );
}
