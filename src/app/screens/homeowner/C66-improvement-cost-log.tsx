import { useState } from 'react';
import { RecordsCrumb, recordBack, recordNav, recordTab } from './_home-records';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useNewUser } from '../../prototype/newUser';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import './C66-improvement-cost-log.css';

// Review change: `when` is the date as YYYY-MM, so the table sorts by it
type Improvement = { id: string; name: string; date: string; when: string; cost: string; proof: string; mobileMeta?: string };

// Review change: windows and a water filter in place of the AC condenser and water heater, which are still the old ones on
// their appliance pages and in the budget
const IMPROVEMENTS: Improvement[] = [
  {
    id: 'windows',
    name: 'Dual-pane windows',
    date: 'Jun 2025',
    when: '2025-06',
    cost: '$6,200',
    proof: 'Receipt · permit',
    mobileMeta: '$6,200 · permit P-24-1182',
  },
  { id: 'counters', name: 'Kitchen counters', date: 'Feb 2025', when: '2025-02', cost: '$4,800', proof: 'Receipt', mobileMeta: '$4,800 · receipt attached' },
  { id: 'filter', name: 'Whole-home water filter', date: 'Aug 2024', when: '2024-08', cost: '$1,650', proof: 'No receipt', mobileMeta: '$1,650 · no receipt' },
  { id: 'patio', name: 'Patio cover', date: 'May 2023', when: '2023-05', cost: '$5,800', proof: 'Receipt · permit' },
];

type Choice = 'improvement' | 'repair';

/**
 * C66 Improvement cost log — Figma mobile 216:16130 (batch 211:54170), web 216:18227 (batch 211:54171).
 * J1 Home record & maintenance step 11. No Empty/Loading/Error frames are drawn for this screen.
 * "Improvement or repair?" is a two-way choice (the picked one shows as primary); web "Add improvement" is the
 * primary CTA (next step). Mobile has no single CTA, so the prototype bar moves on.
 */
export default function ImprovementCostLog(_: ScreenProps) {
  // Review change: the home you're in (a new homeowner's own address), not the demo's 2218 W Palm Ln
  const currentHome = useCurrentHome().home;
  const { device } = usePrototype();
  const flow = useFlow();
  const [choice, setChoice] = useState<Choice>('improvement');
  // Review change: the new homeowner has logged nothing: $0 totals, no improvements and no finished job to sort (an
  // empty line instead). They used to see the demo's four improvements ($18,450: windows, kitchen counters, a water
  // filter, patio cover) and its Nov 12 plumbing job.
  const fresh = useNewUser() === 'homeowner';
  const improvements = fresh ? [] : IMPROVEMENTS;
  const emptyLine = (
    <p className="hc-medium hc-muted">No improvements logged yet. Add one with its receipt and permit; projects you finish show up here to sort.</p>
  );
  // Review change: the improvements table uses the shared DataTable: search, sort by a column (Date by month, Cost as
  // money), filter by Proof, drag columns into another order; on the phone the same rows, with search, filter and Sort by
  const improvementsTable = (mobile: boolean) => (
    <DataTable<Improvement>
      id="improvements"
      label="improvements"
      layout={mobile ? 'list' : 'table'}
      rows={mobile ? improvements.filter((i) => i.mobileMeta) : improvements}
      rowKey={(i) => i.id}
      searchText={(i) => [i.date, i.mobileMeta ?? ''].join(' ')}
      tableClassName="hc-c66-table"
      columns={[
        { key: 'improvement', label: 'Improvement', rowHeader: true, value: (i) => i.name, render: (i) => i.name },
        { key: 'date', label: 'Date', className: 'hc-c66-col-date', value: (i) => i.when, render: (i) => i.date },
        { key: 'cost', label: 'Cost', className: 'hc-c66-col-cost', value: (i) => i.cost, render: (i) => i.cost },
        { key: 'proof', label: 'Proof', className: 'hc-c66-col-proof', filter: true, value: (i) => i.proof, render: (i) => i.proof },
      ]}
      renderList={(list) => (
        <div className="hc-c66-content">
          {list.map((i) => (
            <TaskRow key={i.id} title={`${i.name} · ${i.date}`} meta={i.mobileMeta} tag="DIY" />
          ))}
        </div>
      )}
    />
  );

  const choiceButtons = (full: boolean) => (
    <div className="hc-c66-actions" role="group" aria-label="Improvement or repair?">
      {(['improvement', 'repair'] as const).map((c) => (
        <Button
          key={c}
          variant={choice === c ? 'primary' : 'secondary'}
          aria-pressed={choice === c}
          fullWidth={full}
          onClick={() => setChoice(c)}
        >
          {c === 'improvement' ? 'Improvement' : 'Repair'}
        </Button>
      ))}
    </div>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Improvements', backTo: recordBack('documents') }} tab={recordTab('documents')} background="page">
        <div className="hc-c66-content">
          <div className="hc-c66-stats">
            <div className="hc-c66-stat">
              <span className="hc-small hc-muted">All improvements</span>
              <span className="hc-large-bold">{fresh ? '$0' : '$18,450'}</span>
            </div>
            <div className="hc-c66-stat">
              <span className="hc-small hc-muted">This year</span>
              <span className="hc-large-bold">{fresh ? '$0' : '$6,200'}</span>
            </div>
          </div>
          {fresh ? (
            emptyLine
          ) : (
            <>
              <Banner tone="info" title="Improvement or repair?">
                Your Nov 12 plumbing project was added. Choose how it counts.
              </Banner>
              {choiceButtons(true)}
            </>
          )}
          {!fresh && improvementsTable(true)}
          <button type="button" className="hc-c66-link hc-focus-ring" disabled>
            Export PDF or CSV
          </button>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav={recordNav('documents')}>
      <div className="hc-web">
        {/* Review change: Records is split up; this page now sits under Documents (_home-records.tsx) */}
        <RecordsCrumb place="documents" current="Improvements" />
        <header className="hc-c66-web__head">
          <h1 className="hc-h2">Improvements</h1>
          <p className="hc-medium hc-muted">Capital improvements for {currentHome.address} · receipts and permits attached</p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c66-web__main">
            {fresh ? (
              emptyLine
            ) : (
              improvementsTable(false)
            )}
            <div className="hc-c66-actions">
              <Button onClick={flow.goNext}>Add improvement</Button>
              <Button variant="secondary">Export PDF or CSV</Button>
            </div>
          </div>
          <aside className="hc-c66-web__side">
            {!fresh && (
            <Card>
              <h2 className="hc-large-bold">Improvement or repair?</h2>
              <p className="hc-medium">Nov 12 · Copperwick Pipe Co. · repipe kitchen line · $1,240</p>
              {choiceButtons(false)}
              <p className="hc-small hc-muted">Check with a tax adviser on what counts.</p>
            </Card>
            )}
            <Card>
              <h2 className="hc-large-bold">Totals</h2>
              <MetricRow label="Improvements" value={fresh ? '$0' : '$18,450'} />
              <MetricRow label="With receipts" value={fresh ? 'None yet' : '3 of 4'} />
            </Card>
          </aside>
        </div>
      </div>
    </WebShell>
  );
}
