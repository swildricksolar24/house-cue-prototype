import { useState } from 'react';
import { Explainer, ExplainedTitle } from '../../shells/Explainer';
import { RecordsCrumb, recordBack, recordNav, recordTab } from './_home-records';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { useEmbedded } from '../../shells/Embedded';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import './C71-replacement-budget.css';

type Item = { id: string; name: string; year: string; cost: string; age: string; mobileMeta?: string };

const ITEMS: Item[] = [
  { id: 'water-heater', name: 'Water Heater', year: '2028', cost: '$1,650', age: '9 of 12 yrs', mobileMeta: '$1,650 est. · age 9 of 12 years' },
  { id: 'ac', name: 'AC condenser', year: '2029', cost: '$6,200', age: '11 of 15 yrs', mobileMeta: '$6,200 est. · age 11 of 15 years' },
  { id: 'roof', name: 'Roof coating', year: '2031', cost: '$2,400', age: '5 of 10 yrs', mobileMeta: '$2,400 est. · last done 2021' },
  { id: 'dishwasher', name: 'Dishwasher', year: '2032', cost: '$900', age: '4 of 10 yrs' },
];

const STATS = [
  { label: 'Monthly target', value: '$118' },
  { label: 'Next 5 years', value: '$7,050' },
];
const NO_STATS = STATS.map((s) => ({ ...s, value: '$0' }));

/**
 * C71 Replacement budget — Figma mobile 216:15974 (batch 211:56277), web 216:18076 (batch 211:56278).
 * J1 Home record & maintenance step 10. No Empty/Loading/Error frames are drawn for this screen.
 * Mobile "Adjust assumptions" opens the web Assumptions card inline; its Save is the primary CTA (next step).
 */
export default function ReplacementBudget(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [lifespan, setLifespan] = useState('15 years');
  // Review change: the form starts blank for everyone: Already saved is empty (the lifespan is a reference value,
  // kept); the sample amount is the helper menu's Homeowner Demo fill-in (on the phone once Adjust assumptions is open)
  const [saved, setSaved] = useState('');
  const [showAssumptions, setShowAssumptions] = useState(false);
  // Review change: shown on a property's Budget tab (_budget.tsx): a section heading, no breadcrumb, and Save keeps you
  // there (a note) instead of going on to the next journey step. A new homeowner has no replacements coming yet.
  const embedded = useEmbedded();
  const fresh = useNewUser() === 'homeowner';
  const [savedNote, setSavedNote] = useState(false);
  const save = () => (embedded ? setSavedNote(true) : flow.goNext());
  useDemoActions(device === 'mobile' && !showAssumptions ? [] : [{ label: 'Homeowner Demo', onClick: () => setSaved('$1,200') }]);

  const stats = (
    <div className="hc-c71-stats">
      {(fresh ? NO_STATS : STATS).map((s) => (
        <div key={s.label} className="hc-c71-stat">
          <span className="hc-small hc-muted">{s.label}</span>
          <span className="hc-large-bold">{s.value}</span>
        </div>
      ))}
    </div>
  );

  const assumptions = (
    <Card aria-label="Assumptions">
      <h2 className="hc-large-bold">Assumptions</h2>
      <Input label="AC condenser lifespan" type="number" value={lifespan} onValueChange={setLifespan} />
      <Input
        label="Already saved"
        type="number"
        placeholder="e.g. $1,200"
        value={saved}
        onValueChange={(v) => {
          setSaved(v);
          setSavedNote(false);
        }}
      />
      <p className="hc-small hc-muted">Lifespans from the Care Library; costs from local fair-price data.</p>
      <div className="hc-c71-actions">
        <Button onClick={save}>Save</Button>
        {savedNote && (
          <span className="hc-small hc-muted" role="status">
            Saved
          </span>
        )}
      </div>
    </Card>
  );

  // Review change: the replacements table uses the shared DataTable: search, sort by a column (Replace in as a year, Est.
  // cost as money), drag columns into another order; on the phone the same rows, with search and Sort by. No column to
  // filter by.
  const itemsTable = (mobile: boolean) =>
    fresh ? (
      <p className="hc-medium hc-muted">No replacements coming up yet. Add your appliances with their age, and HouseCue estimates when each is due and what to set aside.</p>
    ) : (
    <DataTable<Item>
      id="replacement-budget"
      compactTools
      label="replacements"
      layout={mobile ? 'list' : 'table'}
      rows={mobile ? ITEMS.filter((i) => i.mobileMeta) : ITEMS}
      rowKey={(i) => i.id}
      searchText={(i) => i.mobileMeta ?? ''}
      tableClassName="hc-c71-table"
      columns={[
        { key: 'item', label: 'Item', rowHeader: true, value: (i) => i.name, render: (i) => i.name },
        { key: 'year', label: 'Replace in', className: 'hc-c71-col-year', value: (i) => Number(i.year), render: (i) => i.year },
        { key: 'cost', label: 'Est. cost', className: 'hc-c71-col-cost', value: (i) => i.cost, render: (i) => i.cost },
        { key: 'age', label: 'Age', className: 'hc-c71-col-age', value: (i) => i.age, render: (i) => i.age },
      ]}
      renderList={(list) => (
        <div className="hc-c71-content">
          {list.map((i) => (
            <TaskRow key={i.id} title={`${i.name} · ${i.year}`} meta={i.mobileMeta} />
          ))}
        </div>
      )}
    />
    );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Coming Replacements', backTo: recordBack('budget') }} tab={recordTab('budget')} background="page">
        <div className="hc-c71-content">
          {embedded ? (
            <ExplainedTitle k="coming-replacements">
              <h2 className="hc-h3">Coming Replacements</h2>
            </ExplainedTitle>
          ) : (
            <Explainer k="coming-replacements" />
          )}
          {stats}
          {itemsTable(true)}
          <button
            type="button"
            className="hc-c71-link hc-focus-ring"
            aria-expanded={showAssumptions}
            onClick={() => setShowAssumptions((s) => !s)}
          >
            Adjust assumptions
          </button>
          {showAssumptions && assumptions}
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav={recordNav('budget')}>
      <div className="hc-web">
        {/* Review change: this page sits under Budget (was Plan; _home-records.tsx) */}
        {!embedded && <RecordsCrumb place="budget" current="Coming Replacements" />}
        <header className="hc-c71-web__head">
          {embedded ? <h2 className="hc-h3">Coming Replacements</h2> : <h1 className="hc-h2">Coming Replacements</h1>}
          <p className="hc-medium hc-muted">When big items are due and what to set aside each month</p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c71-web__main">
            {itemsTable(false)}
          </div>
          <aside className="hc-c71-web__side">
            {stats}
            {assumptions}
          </aside>
        </div>
      </div>
    </WebShell>
  );
}
