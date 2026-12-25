import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { RadioList, SelectRowButton, SupportPage, supportPath, useCrumb } from './_console';
import { setMark, useSupportState } from './_support-data';

type List = 'unanswered' | 'appeals' | 'product';
type Claim = {
  id: string;
  claim: string;
  vendor: string;
  job: string;
  status: string;
  tone: StatusTone;
  list: List;
  details: [string, string][];
};

const CLAIMS: Claim[] = [
  {
    id: 'wh',
    claim: 'Water heater leaking again',
    vendor: 'Copperwick Pipe Co.',
    job: 'Aug 12',
    status: 'Appeal',
    tone: 'warning',
    list: 'appeals',
    details: [
      ['Vendor decision', 'Not covered: dropped-object damage'],
      ['Vendor warranty', '1 year, parts and labor'],
      ['Homeowner evidence', '2 photos · drain valve leak'],
    ],
  },
  {
    id: 'ac',
    claim: 'AC not cooling',
    vendor: 'Zephyrline HVAC',
    job: 'Jun 3',
    status: 'No reply 3 days',
    tone: 'danger',
    list: 'unanswered',
    details: [
      ['Vendor decision', 'No reply in 3 business days'],
      ['Vendor warranty', '90 days, labor'],
      ['Homeowner evidence', 'Thermostat reading · 1 video'],
    ],
  },
  {
    id: 'gd',
    claim: 'Garage door won’t close',
    vendor: 'Saguaro Handyman Co.',
    job: 'Sep 2',
    status: 'No reply 4 days',
    tone: 'danger',
    list: 'unanswered',
    details: [
      ['Vendor decision', 'No reply in 4 business days'],
      ['Vendor warranty', '6 months, labor'],
      ['Homeowner evidence', '1 video · sensor blinking'],
    ],
  },
  ...[
    ['dw', 'Dishwasher pump', 'Jul 8', 'With manufacturer'],
    ['el', 'Water heater element', 'Aug 12', 'With manufacturer'],
    ['th', 'Smart thermostat', 'Oct 1', 'Replaced'],
  ].map(
    ([id, claim, job, status]): Claim => ({
      id,
      claim,
      vendor: 'Manufacturer',
      job,
      status,
      tone: status === 'Replaced' ? 'success' : 'neutral',
      list: 'product',
      details: [
        ['Covered by', 'The manufacturer’s product warranty'],
        ['HouseCue', 'Tracking only'],
      ],
    }),
  ),
];
const LIST_LABEL: Record<List, string> = { unanswered: 'Unanswered', appeals: 'Appeals', product: 'Product claims (tracking only)' };

/**
 * SS17 Warranty claim handling — Figma web 214:3006 (J3 Support, SW10). Claims vendors haven't answered in 3 business
 * days, homeowner appeals against "not covered", and product claims (tracked only). A row shows the claim beside the
 * table; Uphold or Deny with a reason saves the decision (both start blank; Support Demo fills them, as drawn).
 * Review change: the list counts count the rows; an upheld claim links to the Refund and credit tool (SS10).
 */
export default function WarrantyClaimHandling(_: ScreenProps) {
  const state = useSupportState();
  const [list, setList] = useState<List>('appeals');
  const [picked, setPicked] = useState<string | null>(null);
  const [decision, setDecision] = useState<'uphold' | 'deny' | ''>('');
  const [reason, setReason] = useState('');
  const rows = CLAIMS.filter((c) => c.list === list);
  const current = rows.find((c) => c.id === picked) ?? rows[0];
  const saved = state.marks[`warranty:${current.id}`];

  useDemoActions(
    current.list !== 'product' && !saved
      ? [
          {
            label: 'Support Demo',
            onClick: () => {
              setDecision('uphold');
              setReason('Leak is at the valve the vendor replaced');
            },
          },
        ]
      : [],
  );

  const pick = (id: string) => {
    setPicked(id);
    setDecision('');
    setReason('');
  };

  return (
    <SupportPage
      active="disputes"
      breadcrumb={useCrumb('Warranty claim handling')}
      title="Warranty claims"
      subtitle="Unanswered after 3 business days, and homeowner appeals against “not covered”"
    >
      <ChipGroup>
        {(['unanswered', 'appeals', 'product'] as List[]).map((l) => (
          <Chip
            key={l}
            selected={list === l}
            onClick={() => {
              setList(l);
              pick('');
            }}
          >
            {LIST_LABEL[l]} · {CLAIMS.filter((c) => c.list === l).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support__cols">
        <div className="hc-support__col">
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Claim</th>
                  <th scope="col">Vendor</th>
                  <th scope="col">Original job</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const d = state.marks[`warranty:${c.id}`];
                  return (
                    <tr key={c.id} className={c.id === current.id ? 'is-current' : undefined}>
                      <th scope="row">
                        <SelectRowButton onClick={() => pick(c.id)}>{c.claim}</SelectRowButton>
                      </th>
                      <td>{c.vendor}</td>
                      <td>{c.job}</td>
                      <td>
                        {d ? (
                          <StatusPill label={d.startsWith('uphold') ? 'Upheld' : 'Denied'} tone={d.startsWith('uphold') ? 'success' : 'neutral'} />
                        ) : (
                          <StatusPill label={c.status} tone={c.tone} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <Card className="hc-support__side" gap={3}>
          <h2 className="hc-large-bold">
            {current.list === 'appeals' ? `Appeal: ${current.claim.toLowerCase()}` : current.claim}
          </h2>
          <dl className="hc-support-kv">
            {current.details.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {current.list === 'product' ? (
            <p className="hc-small hc-muted">The manufacturer decides product claims. HouseCue tracks them so the agent can follow up.</p>
          ) : saved ? (
            <Banner tone="success" title={saved.startsWith('uphold') ? 'Upheld' : 'Denied'}>
              {saved.startsWith('uphold') ? (
                <>
                  The vendor is asked to repair it, or you refund the repair cost with a clawback.{' '}
                  <Link to={supportPath('SS10', '?from=warranty')}>Open refunds</Link>
                </>
              ) : (
                'The homeowner sees the reason and can request quotes.'
              )}
            </Banner>
          ) : (
            <>
              <RadioList
                legend="Decision" required
                name="ss17-decision"
                value={decision}
                onChange={setDecision}
                options={[
                  { value: 'uphold', label: 'Uphold the appeal', hint: 'Ask the vendor to repair, or refund the repair cost (SS10) with a clawback' },
                  { value: 'deny', label: 'Deny', hint: 'Homeowner sees the reason and can request quotes' },
                ]}
              />
              <Input label="Reason" required value={reason} onValueChange={setReason} />
              <Button disabled={!decision || !reason.trim()} onClick={() => setMark(`warranty:${current.id}`, `${decision}|${reason.trim()}`)}>
                Save decision
              </Button>
            </>
          )}
          <p className="hc-small hc-muted">Appeals are free. With strong evidence, T&amp;S can propose removal.</p>
        </Card>
      </div>
    </SupportPage>
  );
}
