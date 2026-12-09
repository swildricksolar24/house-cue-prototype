import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Select } from '../../../components/Select/Select';
import { findHomeItem, itemAge, itemPlaces, itemRooms, planTaskDetails } from '../../data/sample';
import { accountState, itemDetails, type HistoryKind, type ItemHistory } from './_item-details';
import { TaskIcon } from './_task-icon';
import { AGENT_PAUSED, useAgentPaused } from '../../prototype/agentPaused';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import './C40-my-jobs.css';
import './C23-system-detail.css';

type Tab = 'History' | 'Warranty' | 'Documents' | 'Tasks' | 'Live data';

/**
 * The Plan task (its planTaskDetails id) for one of an item's tasks: the same title, or the same item and last word
 * ("Clean condenser coils" → Clean AC condenser coils). None for a booked pro visit.
 */
function planTaskId(itemName: string, title: string) {
  const entries = Object.entries(planTaskDetails);
  const exact = entries.find(([, d]) => d.title === title);
  if (exact) return exact[0];
  const last = title.split(' ').pop()!.toLowerCase();
  return entries.find(([, d]) => d.item.split(' · ')[0] === itemName && d.title.toLowerCase().endsWith(last))?.[0];
}

const KIND_TONE: Record<HistoryKind, StatusTone> = { Job: 'info', Task: 'success', 'Check-up': 'neutral' };

/**
 * C23 System detail (AC / heat pump) — Figma mobile 216:15205, web 216:16933 (J1 Home record step 3). No state frames on B2.
 * Review change: shows the item from ?item=<id> (data/sample.ts homeItems, opened from the Systems and appliances list,
 * C05 ?view=items); with no item it's the AC as before. Each item's history, warranty, documents and devices come from
 * _item-details.ts.
 * Opened from the list (&from=items) the back link returns to it, otherwise to Home.
 */
export default function SystemDetail(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const item = findHomeItem(params.get('item'));
  // Review change: every item has invented history, warranty, documents and devices (_item-details.ts)
  const details = itemDetails[item.id];
  const fromList = params.get('from') === 'items';
  const back = fromList
    ? { label: 'Systems and appliances', go: () => flow.go('C05', '?view=items') }
    : { label: 'Home', go: () => flow.go('C08') };
  const upcoming = item.tasks ?? [];
  // Review change: Ask the agent is greyed out while the agent is paused (shortcuts panel switch)
  const agentPaused = useAgentPaused();
  // Review change: Ask the agent opens the agent with this item's details filled in (was an empty chat)
  const askAgent = () => flow.go('C09', `?item=${item.id}${fromList ? '&from=items' : ''}`);
  const [tab, setTab] = useState<Tab>('History');
  const [editing, setEditing] = useState<string | null>(null);
  const [facts, setFacts] = useState({
    model: item.model,
    age: `${2025 - item.installed} years · expected life ${item.life.replace(' years', '')}`,
    serial: details?.serial ?? 'Not added',
    installed: itemAge(item),
    life: `${item.life} (Care Library)`,
    location: item.where,
  });
  const [webEdit, setWebEdit] = useState(false);

  const tabs: Tab[] = device === 'mobile' ? ['History', 'Warranty', 'Documents', 'Tasks'] : ['History', 'Warranty', 'Documents', 'Tasks', 'Live data'];

  const tabId = (t: Tab) => `hc-c23-tab-${t.toLowerCase().replace(' ', '-')}`;
  // Arrow keys, Home and End move between the tabs (and show that tab)
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.indexOf(tab);
    const next =
      e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length]
      : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length]
      : e.key === 'Home' ? tabs[0]
      : e.key === 'End' ? tabs[tabs.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    document.getElementById(tabId(next))?.focus();
  };

  // Review change: every tab uses My jobs' table card (web) and list rows (mobile): an icon tile with the name (and a
  // line under it), the tab's columns, and a pill at the right. History was first; Warranty, Documents, Tasks and Live
  // data were TaskRow lists.
  type ItemRow = { key: string; icon: ReactNode; title: string; sub?: string; cells: ReactNode[]; mobileSub: string; pill: ReactNode; onClick?: () => void };
  const tile = (icon: ReactNode) => (
    <span className="hc-c40-job-icon" aria-hidden>
      {icon}
    </span>
  );
  const onRowKey = (r: ItemRow) => (e: KeyboardEvent) => {
    if (r.onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      r.onClick();
    }
  };
  const itemTable = (cols: string[], rows: ItemRow[]) =>
    device === 'mobile' ? (
      <div className="hc-c40-tenant-list">
        {rows.map((r) => (
          <div
            key={r.key}
            className={r.onClick ? 'hc-c40-tenant-row hc-c40-tenant-row--link' : 'hc-c40-tenant-row'}
            onClick={r.onClick}
            onKeyDown={onRowKey(r)}
            role={r.onClick ? 'button' : undefined}
            tabIndex={r.onClick ? 0 : undefined}
          >
            {tile(r.icon)}
            <div className="hc-c40-tenant-row__text">
              <p className="hc-medium-semibold">{r.title}</p>
              <p className="hc-small hc-muted">{r.mobileSub}</p>
            </div>
            {r.pill}
          </div>
        ))}
      </div>
    ) : (
      <div className="hc-c40-table-wrap hc-c40-table-wrap--flush">
        <table className={`hc-c40-table hc-c23-table hc-c23-table--cols-${cols.length}`}>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={r.onClick ? 'hc-c40-row--link' : undefined} onClick={r.onClick} onKeyDown={onRowKey(r)} tabIndex={r.onClick ? 0 : undefined}>
                <th scope="row">
                  <div className="hc-c40-job-cell">
                    {tile(r.icon)}
                    <div className="hc-c40-job">
                      <span>{r.title}</span>
                      {r.sub && <span className="hc-small hc-muted">{r.sub}</span>}
                    </div>
                  </div>
                </th>
                {r.cells.map((c, i) => (
                  <td key={i}>{c}</td>
                ))}
                <td>{r.pill}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  const empty = (text: string) => <p className="hc-medium hc-muted">{text}</p>;
  const more = (label: string, code: string) => (
    <button type="button" className="hc-c23-link hc-focus-ring" onClick={() => flow.go(code)}>
      {label} ›
    </button>
  );

  // History: what was done (date and note under it), who did it, the cost, Job / Task / Check-up
  const history = details?.history ?? [];
  const historyBody = history.length
    ? itemTable(
        ['What', 'Done by', 'Cost', 'Type'],
        history.map((h: ItemHistory) => ({
          key: h.title,
          icon: h.kind === 'Job' ? <TaskIcon kind="wrench" /> : <Icon name={h.kind === 'Task' ? 'tasks' : 'visibility'} size={24} />,
          title: h.title,
          sub: h.note ? `${h.date} · ${h.note}` : h.date,
          cells: [h.by, h.cost ?? '—'],
          mobileSub: [h.date, h.by, h.cost].filter(Boolean).join(' · '),
          pill: <StatusPill label={h.kind} tone={KIND_TONE[h.kind]} />,
        })),
      )
    : empty('Nothing logged yet. Jobs, tasks and check-ups for this item show up here.');

  // Warranty: who gives it (the kind of cover under it), when it ends, Active / Expired
  const warranty = details?.warranty;
  const warrantyBody = warranty
    ? (() => {
        const [kind, ends] = warranty.meta.split(' · ');
        return itemTable(
          ['Warranty', 'Ends', 'Status'],
          [
            {
              key: warranty.title,
              icon: <Icon name="shield" size={24} />,
              title: warranty.title,
              sub: kind,
              cells: [ends.replace(/^(ends|ended) /, '').replace(/^./, (c) => c.toUpperCase())],
              mobileSub: warranty.meta,
              pill: <StatusPill label={warranty.tag} tone={warranty.tag === 'Active' ? 'success' : 'neutral'} />,
            },
          ],
        );
      })()
    : empty('No warranty added for this item.');

  // Documents: the document (where it's from and its date under it), its type
  const docs = details?.documents ?? [];
  const docsBody = docs.length
    ? itemTable(
        ['Document', 'Type'],
        docs.map((d) => ({
          key: d.title,
          icon: <Icon name="document" size={24} />,
          title: d.title,
          sub: d.meta,
          cells: [],
          mobileSub: d.meta,
          pill: <StatusPill label={d.tag} tone={d.tone} />,
        })),
      )
    : empty('No documents for this item yet.');

  // Tasks: the task, when it's due, DIY / Pro / Overdue / Check-up; a row opens the task (C12), as before
  const tasksBody = upcoming.length
    ? itemTable(
        ['Task', 'Due', 'Type'],
        upcoming.map((t) => ({
          key: t.title,
          icon: <Icon name="tasks" size={24} />,
          title: t.title,
          cells: [t.meta.replace(/^Due /, '')],
          mobileSub: t.meta,
          pill: <StatusPill label={t.tag} tone={t.tag === 'Overdue' ? 'danger' : 'info'} />,
          // Review change: a row opens that task (was always the HVAC filter task) and the task page knows it came from
          // this item, for its breadcrumb; the garbage disposal's booked pro visit isn't a Plan task, so it doesn't open
          onClick: planTaskId(item.name, t.title)
            ? () => flow.go('C12', `?task=${planTaskId(item.name, t.title)}&item=${item.id}${fromList ? '&items=1' : ''}`)
            : undefined,
        })),
      )
    : empty('No tasks scheduled.');

  // Live data: the device (its room under it), its account, the reading, Live / Paused / Not connected. A reading only
  // while the account is connected; Apple Home's devices are paused until you sign in again, Alexa / Ring's need
  // connecting (as on Connected devices)
  const devices = details?.devices ?? [];
  const deviceState = devices.length ? accountState[devices[0].platform] : 'Live';
  const devicesBody = devices.length ? (
    <>
      {itemTable(
        ['Device', 'Account', 'Reading', 'Status'],
        devices.map((d) => {
          const state = accountState[d.platform] ?? 'Live';
          const reading = state === 'Live' ? d.reading : state === 'Paused' ? 'Paused until you sign in again' : 'Connect it to see readings';
          return {
            key: `${d.name}-${d.room}`,
            icon: <Icon name="devices" size={24} />,
            title: d.name,
            sub: d.room,
            // No reading while paused or not connected (the pill says why, the link under the table fixes it)
            cells: [d.platform, state === 'Live' ? d.reading : '—'],
            mobileSub: `${d.room} · ${d.platform} · ${reading.replace(/^./, (c) => c.toLowerCase())}`,
            pill: <StatusPill label={state} tone={state === 'Live' ? 'success' : state === 'Paused' ? 'warning' : 'neutral'} />,
          };
        }),
      )}
      {/* Review change: no All connected devices link (the Sign in again / Connect links stay) */}
      {deviceState === 'Paused'
        ? more(`Sign in to ${devices[0].platform} again`, 'C46')
        : deviceState === 'Not connected'
          ? more(`Connect ${devices[0].platform}`, 'C46')
          : null}
    </>
  ) : (
    empty('No device connected for this item.')
  );

  // Review change: no All warranties and claims or Open the document vault links in their tabs
  const panel: Record<Tab, ReactNode> = {
    History: historyBody,
    Warranty: warrantyBody,
    Documents: docsBody,
    Tasks: tasksBody,
    'Live data': devicesBody,
  };

  // Review change: the section tabs and their content share one card; each tab shows its content below the tabs (was
  // chips above the cards, with Warranty, Documents and Live data opening their own pages)
  const sections = (
    <Card className="hc-c23-sections" padding="large" gap={1} aria-label={`${item.name} details`}>
      <ChipGroup className="hc-c23-chips" role="tablist" aria-label="Sections" onKeyDown={onTabKey}>
        {tabs.map((t) => (
          <Chip
            key={t}
            id={tabId(t)}
            className="hc-c23-chip"
            role="tab"
            selected={tab === t}
            aria-selected={tab === t}
            aria-controls="hc-c23-panel"
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
          >
            {t}
          </Chip>
        ))}
      </ChipGroup>
      <div id="hc-c23-panel" className="hc-c23-panel" role="tabpanel" aria-labelledby={tabId(tab)}>
        {panel[tab]}
      </div>
    </Card>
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
        {/* Review change: Ask the agent on mobile too (web only before), with this item's details filled in */}
        <Button fullWidth onClick={askAgent} disabled={agentPaused} title={agentPaused ? AGENT_PAUSED : undefined}>
          Ask the agent
        </Button>
        {sections}
      </MobileShell>
    );
  }

  // Review change: Location is a dropdown of the home's rooms (as on Systems and appliances: the rooms, Outside, Whole
  // home); a place that isn't one of them ("Side yard") starts on its room ("Outside")
  const locationValue = itemPlaces.includes(facts.location) ? facts.location : (itemRooms(item)[0] ?? 'Whole home');
  const webField = (key: keyof typeof facts, label: string) =>
    webEdit && key === 'location' ? (
      <div className="hc-c23-edit" key={key}>
        <Select
          label={label}
          placeholder=""
          options={itemPlaces.map((p) => ({ value: p, label: p }))}
          value={locationValue}
          onValueChange={(v) => setFacts((f) => ({ ...f, location: v }))}
        />
      </div>
    ) : webEdit ? (
      <div className="hc-c23-edit" key={key}>
        <Input label={label} value={facts[key]} onValueChange={(v) => setFacts((f) => ({ ...f, [key]: v }))} />
      </div>
    ) : (
      <DetailRow key={key} label={label} value={facts[key]} />
    );

  return (
    <WebShell nav="home">
      <div className="hc-web">
        {/* Review change: opened from Systems and appliances the breadcrumb goes through it (Home / Systems and
            appliances / <item>); otherwise it's the automatic Home / <item> */}
        {fromList && <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C08')} trail={[{ label: 'Your home', to: screenPath('C08') }, { label: 'Systems and appliances', onClick: back.go }]} current={item.name} />}
        {/* Review change: no ‹ Systems and appliances back link when opened from the list (the breadcrumb goes back) */}
        {!fromList && (
          <button type="button" className="hc-c23-back" onClick={back.go}>
            ‹ {back.label}
          </button>
        )}
        <div className="hc-c23-web__head">
          <h1 className="hc-h2">{item.name}</h1>
          <Button variant="secondary" onClick={() => setWebEdit((e) => !e)}>
            {webEdit ? 'Done' : 'Edit'}
          </Button>
          {/* Review change: Ask the agent opens the agent with this item's details filled in (was an empty chat) */}
          <Button onClick={askAgent} disabled={agentPaused} title={agentPaused ? AGENT_PAUSED : undefined}>Ask the agent</Button>
        </div>
        <div className="hc-web__cols">
          <Card className="hc-c23-web__facts" padding="large" gap={1}>
            <ImagePlaceholder label="Photo of the unit" height={180} />
            {/* Review change: the details two to a row (was one per row), also while editing */}
            <div className="hc-c23-facts">
              {webField('model', 'Brand and model')}
              {webField('serial', 'Serial')}
              {webField('installed', 'Installed')}
              {webField('life', 'Expected life')}
              {webField('location', 'Location')}
              <DetailRow label="Warranty" value={warranty ? `${warranty.title} · ${warranty.meta.split(' · ')[1]}` : 'Not added'} />
            </div>
          </Card>
          <div className="hc-c23-web__main">
            {sections}
          </div>
        </div>
      </div>
    </WebShell>
  );
}
