import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { findHomeItem, itemAge } from '../../data/sample';
import { AGENT_PAUSED, useAgentPaused } from '../../prototype/agentPaused';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C23-system-detail.css';

type Tab = 'History' | 'Warranty' | 'Documents' | 'Tasks' | 'Live data';

const history = [
  { title: 'AC tune-up', mobile: 'Mar 12, 2025 · Zephyrline HVAC · $149', web: 'Mar 12, 2025 · Zephyrline HVAC · $149 · Job' },
  { title: 'Filter replaced (DIY)', mobile: 'Jan 8, 2025 · photo added', web: 'Jan 8, 2025 · photo added · Task' },
  { title: 'Photo check-up: all good', web: 'Nov 2, 2024 · Check-up' },
  { title: 'Refrigerant top-up', web: 'Jul 20, 2023 · Zephyrline HVAC · $260 · Job' },
];

/**
 * C23 System detail (AC / heat pump) — Figma mobile 216:15205, web 216:16933 (J1 Home record step 3). No state frames on B2.
 * Review change: shows the item from ?item=<id> (data/sample.ts homeItems, opened from the Systems and appliances list,
 * C05 ?view=items); with no item it's the AC as before. Only the AC has logged history; the others say nothing's logged.
 * Opened from the list (&from=items) the back link returns to it, otherwise to Home.
 */
export default function SystemDetail(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const item = findHomeItem(params.get('item'));
  const isAc = item.id === 'ac';
  const fromList = params.get('from') === 'items';
  const back = fromList
    ? { label: 'Systems and appliances', go: () => flow.go('C05', '?view=items') }
    : { label: 'Home', go: () => flow.go('C08') };
  const upcoming = item.tasks ?? [];
  // Review change: Ask the agent is greyed out while the agent is paused (shortcuts panel switch)
  const agentPaused = useAgentPaused();
  const [tab, setTab] = useState<Tab>('History');
  const [editing, setEditing] = useState<string | null>(null);
  const [facts, setFacts] = useState({
    model: item.model,
    age: `${2025 - item.installed} years · expected life ${item.life.replace(' years', '')}`,
    serial: isAc ? 'XR14-•••-2291' : 'Not added',
    installed: itemAge(item),
    life: `${item.life} (Care Library)`,
    location: item.where,
  });
  const [webEdit, setWebEdit] = useState(false);

  const tabs: Tab[] = device === 'mobile' ? ['History', 'Warranty', 'Documents', 'Tasks'] : ['History', 'Warranty', 'Documents', 'Tasks', 'Live data'];

  // History and Tasks switch in place; the other tabs open their own screens.
  const pick = (t: Tab) => {
    if (t === 'Warranty') flow.goNext(); // C25 Warranties and claims is the next J1 step
    else if (t === 'Documents') flow.go('C24');
    else if (t === 'Live data') flow.go('C46');
    else setTab(t);
  };

  const chips = (
    <div className="hc-c23-chips" role="group" aria-label="Sections">
      {tabs.map((t) => (
        <button key={t} type="button" className="hc-c23-chip" aria-pressed={tab === t} onClick={() => pick(t)}>
          {t}
        </button>
      ))}
    </div>
  );

  const historyRows = isAc ? (
    history
      .filter((h) => device === 'web' || h.mobile)
      .map((h) => <ListRow key={h.title} title={h.title} description={device === 'mobile' ? h.mobile : h.web} />)
  ) : (
    <p className="hc-medium hc-muted">Nothing logged yet. Jobs, tasks and check-ups for this item show up here.</p>
  );

  const taskRows = upcoming.length ? (
    upcoming.map((t) => <TaskRow key={t.title} title={t.title} meta={t.meta} tag={t.tag} onClick={() => flow.go('C12')} />)
  ) : (
    <p className="hc-medium hc-muted">No tasks scheduled.</p>
  );

  const field = (key: keyof typeof facts, label: string) =>
    editing === key ? (
      <div className="hc-c23-edit" key={key}>
        <Input
          label={label}
          value={facts[key]}
          onValueChange={(v) => setFacts((f) => ({ ...f, [key]: v }))}
          onBlur={() => setEditing(null)}
          onKeyDown={(e) => e.key === 'Enter' && setEditing(null)}
          autoFocus
        />
      </div>
    ) : (
      <DetailRow key={key} label={label} value={facts[key]} onAction={() => setEditing(key)} />
    );

  if (device === 'mobile') {
    return (
      <MobileShell header={fromList ? { title: item.name, onBack: back.go } : { title: item.name }} tab="home">
        <ImagePlaceholder label="Photo of the unit" height={120} />
        {field('model', 'Model')}
        {field('age', 'Age')}
        {chips}
        {tab === 'History' ? historyRows : <div>{taskRows}</div>}
      </MobileShell>
    );
  }

  const webField = (key: keyof typeof facts, label: string) =>
    webEdit ? (
      <div className="hc-c23-edit" key={key}>
        <Input label={label} value={facts[key]} onValueChange={(v) => setFacts((f) => ({ ...f, [key]: v }))} />
      </div>
    ) : (
      <DetailRow key={key} label={label} value={facts[key]} />
    );

  return (
    <WebShell nav="home">
      <div className="hc-c23-web">
        {/* Review change: opened from Systems and appliances the breadcrumb goes through it (Home / Systems and
            appliances / <item>); otherwise it's the automatic Home / <item> */}
        {fromList && <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C08')} trail={[{ label: 'Systems and appliances', onClick: back.go }]} current={item.name} />}
        <button type="button" className="hc-c23-back" onClick={back.go}>
          ‹ {back.label}
        </button>
        <div className="hc-c23-web__head">
          <h1 className="hc-h2">{item.name}</h1>
          <Button variant="secondary" onClick={() => setWebEdit((e) => !e)}>
            {webEdit ? 'Done' : 'Edit'}
          </Button>
          <Button onClick={() => flow.go('C09')} disabled={agentPaused} title={agentPaused ? AGENT_PAUSED : undefined}>Ask the agent</Button>
        </div>
        <div className="hc-c23-web__cols">
          <section className="hc-c23-card hc-c23-web__facts">
            <ImagePlaceholder label="Photo of the unit" height={180} />
            {webField('model', 'Brand and model')}
            {webField('serial', 'Serial')}
            {webField('installed', 'Installed')}
            {webField('life', 'Expected life')}
            {webField('location', 'Location')}
            <DetailRow label="Warranty" value={isAc ? 'Expired Mar 2021' : 'Not added'} />
          </section>
          <div className="hc-c23-web__main">
            {chips}
            {tab === 'History' && (
              <section className="hc-c23-card">
                <h2 className="hc-large-bold">History</h2>
                {historyRows}
              </section>
            )}
            <section className="hc-c23-card">
              <h2 className="hc-large-bold">Upcoming tasks</h2>
              {taskRows}
            </section>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
