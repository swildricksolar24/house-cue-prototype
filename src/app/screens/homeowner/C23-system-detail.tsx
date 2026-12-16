import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { logActivity } from '../../prototype/activityLog';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useEmbedded } from '../../shells/Embedded';
import { homeTab, itemPath } from './_home-links';
import { Button } from '../../../components/Button/Button';
import { DatePicker, formatIsoDate, fromIsoDate } from '../../../components/DatePicker/DatePicker';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Select } from '../../../components/Select/Select';
import { itemAge, itemRooms, planTaskDetails } from '../../data/sample';
import { accountState, itemDetails, type HistoryKind, type ItemHistory, type ItemRow as DocRow } from './_item-details';
import { TaskIcon } from './_task-icon';
import { AGENT_PAUSED, useAgentPaused } from '../../prototype/agentPaused';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { loadRooms } from './_rooms';
import { PhotoDrop } from './_photo-drop';
import { AddDocumentDialog } from './_c24-add-document';
import { AddWarrantyDialog, WarrantyDetailsDialog } from './_add-warranty-dialog';
import { warrantyActive, warrantyEnds, warrantySummary, type Warranty } from './_warranties';
import { asDocRow, docsLinkedToItem, useLinkedDocsChanged } from './_linked-docs';
import { findItem, isAddedItem, loadItemExtras, saveItemExtras } from './_items';
import { savedItemTasks } from './_saved-tasks';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C40-my-jobs.css';
import './C79-portfolio-dashboard.css';
import './C23-system-detail.css';

// Review change: Overview first (the item's details and photo), then the rest
type Tab = 'Overview' | 'History' | 'Warranty' | 'Documents' | 'Tasks' | 'Live Data';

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
 * Review change: an appliance lives on My Home: it opens as a pop-up on the Appliances tab (_item-dialog.tsx shows this
 * screen inside it). Opened on its own (an old link, the journey step) it goes there, so there's no page for it under
 * the Dashboard any more.
 */
export default function SystemDetail(props: ScreenProps) {
  const embedded = useEmbedded();
  const [params] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  if (!embedded) return <Navigate to={itemPath(findItem(params.get('item'), fresh).id)} replace />;
  return <ItemPage {...props} />;
}

function ItemPage(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  // Review change: an item added on Add an item (_items.ts) opens too, with what was entered for it
  const item = findItem(params.get('item'), fresh);
  const blankFacts = fresh && !isAddedItem(item);
  // Review change: every item has invented history, warranty, documents and devices (_item-details.ts)
  // Review change: the new homeowner (New homeowner on the shortcuts panel) hasn't added any items, so whichever item
  // they open shows only its type and Care Library facts (name, expected life): Brand and model, Serial, Installed, Age
  // and Location read "Not added" (each with its Edit), and History, Warranty, Documents, Tasks and Live data show their
  // empty lines. They used to see the demo homeowner's unit (e.g. Trane XR14, serial XR14-•••-2291, installed 2011 ·
  // 14 years, the Zephyrline HVAC tune-up in History).
  const details = fresh ? undefined : itemDetails[item.id];
  // Review change: it's always the pop-up on My Home's Appliances tab now (it had a back link to a room, Systems and
  // appliances or the Dashboard), so the pages it opens (the agent, a task) lead back there
  const fromList = true;
  const navigate = useNavigate();
  // Review change: a saved item's Tasks are its care tasks from the plan (_saved-tasks.ts); each opens its own task
  const upcoming: { title: string; meta: string; tag: string; id?: string }[] = isAddedItem(item)
    ? savedItemTasks(fresh)
        .filter((s) => s.item.id === item.id)
        .map((s) => ({ id: s.id, title: s.detail.title, meta: `Due ${s.detail.due.split(' · ')[0]}`, tag: s.detail.kind }))
    : fresh
      ? []
      : (item.tasks ?? []);
  // Review change: Ask the agent is greyed out while the agent is paused (shortcuts panel switch)
  const agentPaused = useAgentPaused();
  // Review change: Ask the agent opens the agent with this item's details filled in (was an empty chat)
  const askAgent = () => flow.go('C09', `?item=${item.id}${fromList ? '&from=items' : ''}`);
  // Review change: ?itab= opens a tab other than Overview (a room's Documents tab opens the item's Documents)
  const [tab, setTab] = useState<Tab>(() => (['History', 'Warranty', 'Documents', 'Tasks', 'Live Data'] as Tab[]).find((t) => t.toLowerCase().replace(' ', '-') === params.get('itab')) ?? 'Overview');
  const [editing, setEditing] = useState<string | null>(null);
  // Review change: the photo and installed date set here are kept for the tab (_items.ts item extras)
  const extras = loadItemExtras(fresh, item.id);
  // "Mar 12, 2018 · 7 years old" and the Age row for a picked install date
  const dateFacts = (iso: string) => {
    const d = fromIsoDate(iso);
    const years = d ? 2025 - d.getFullYear() : 0;
    const old = years <= 0 ? 'Under a year old' : `${years} ${years === 1 ? 'year' : 'years'} old`;
    return {
      installed: d ? `${formatIsoDate(iso)} · ${old}` : 'Not added',
      age: d ? `${old.replace(' old', '')} · expected life ${item.life.replace(' years', '')}` : 'Not added',
    };
  };
  const [facts, setFacts] = useState({
    model: blankFacts ? 'Not added' : item.model,
    age: blankFacts || !item.installed ? 'Not added' : `${2025 - item.installed} years · expected life ${item.life.replace(' years', '')}`,
    serial: extras.serial ?? details?.serial ?? item.serial ?? 'Not added',
    installed: blankFacts ? 'Not added' : itemAge(item),
    ...(extras.installedOn !== undefined ? dateFacts(extras.installedOn) : {}),
    ...(extras.age !== undefined && { age: extras.age }),
    // Review change: a saved Expected life is the homeowner's own, so it loses "(Care Library)"; a saved Age is shown as typed
    life: extras.life !== undefined ? extras.life : `${item.life} (Care Library)`,
    location: blankFacts ? 'Not added' : item.where,
  });
  const [webEdit, setWebEdit] = useState(false);
  const addedDocs: DocRow[] = extras.docs ?? [];
  const [addingDoc, setAddingDoc] = useState(false);
  // Review change: edits to Brand and model, Serial, Location, Age and Expected life are kept too (item extras), once the edit ends: web's Done,
  // or the phone row closing (Enter, tapping away, or a room picked). Only what changed is saved; an emptied field reads
  // "Not added".
  const kept = useRef({ model: facts.model, serial: facts.serial, location: facts.location, age: facts.age, life: facts.life });
  useEffect(() => {
    if (webEdit || editing) return;
    const tidy = (v: string) => v.trim() || 'Not added';
    const now = { model: tidy(facts.model), serial: tidy(facts.serial), location: facts.location, age: tidy(facts.age), life: tidy(facts.life) };
    const was = kept.current;
    const changed = (k: keyof typeof now) => now[k] !== was[k];
    if (!['model', 'serial', 'location', 'age', 'life'].some((k) => changed(k as keyof typeof now))) return;
    saveItemExtras(fresh, item.id, {
      ...(changed('model') && { model: now.model }),
      ...(changed('serial') && { serial: now.serial }),
      ...(changed('location') && { where: now.location }),
      ...(changed('age') && { age: now.age }),
      ...(changed('life') && { life: now.life }),
    });
    kept.current = now;
    setFacts((f) => ({ ...f, model: now.model, serial: now.serial, age: now.age, life: now.life }));
  }, [webEdit, editing, facts.model, facts.serial, facts.location, facts.age, facts.life, fresh, item.id]);
  // Review change: Installed is picked on a calendar (was typed in): it opens on January of the item's install year, with a
  // year dropdown; the row then reads "Mar 12, 2018 · 7 years old" and Age follows it. Web: in Edit; phone: tap the row.
  const [installedOn, setInstalledOn] = useState(extras.installedOn ?? '');
  const pickInstalled = (iso: string) => {
    setInstalledOn(iso);
    // a new date sets Age again, so a typed Age is dropped
    saveItemExtras(fresh, item.id, { installedOn: iso, age: undefined });
    // the Age it sets isn't a typed one, so it isn't saved as one
    kept.current = { ...kept.current, age: dateFacts(iso).age };
    setFacts((f) => ({ ...f, ...dateFacts(iso) }));
  };
  const savePhoto = (photo: string | null) => saveItemExtras(fresh, item.id, { photo: photo ?? undefined });
  const installedPicker = (open: boolean) => (
    <div className="hc-c23-edit" key="installed">
      <DatePicker
        label="Installed"
        value={installedOn}
        onValueChange={pickInstalled}
        placeholder={facts.installed}
        openTo={item.installed && !blankFacts ? new Date(item.installed, 0, 1) : undefined}
        years={[1970, 2026]}
        defaultOpen={open}
        onClose={open ? () => setEditing(null) : undefined}
      />
    </div>
  );

  // Review change: the tabs head the pop-up, the same on web and phone (Live data was web only)
  const tabs: Tab[] = ['Overview', 'History', 'Warranty', 'Documents', 'Tasks', 'Live Data'];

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
      // Review change: the table's own border only (it sat in a card, a border around a border)
      <div className="hc-c40-table-wrap">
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
  // Review change: Add Warranty adds the homeowner's own (type, provider, length, coverage, terms, documents, files and
  // web links; _add-warranty-dialog.tsx), listed first and kept with the item; one opens in the same pop-up to change
  // or remove it
  const warranty = details?.warranty;
  const [warranties, setWarranties] = useState<Warranty[]>(extras.warranties ?? []);
  const [warrantyDialog, setWarrantyDialog] = useState<Warranty | 'new' | null>(null);
  // Review change: a warranty row opens its details (Edit Warranty there opens the form)
  const [viewing, setViewing] = useState<Warranty | null>(null);
  const saveWarranties = (next: Warranty[], title: string) => {
    setWarranties(next);
    saveItemExtras(fresh, item.id, { warranties: next });
    logActivity({ category: 'home', title, detail: item.name });
    setWarrantyDialog(null);
  };
  const ownWarrantyRows = warranties.map((w) => ({
    key: w.id,
    icon: <Icon name="shield" size={24} />,
    title: w.provider,
    sub: warrantySummary(w),
    cells: [warrantyEnds(w)],
    mobileSub: `${warrantySummary(w)} · ends ${warrantyEnds(w)}`,
    pill: <StatusPill label={warrantyActive(w) ? 'Active' : 'Expired'} tone={warrantyActive(w) ? 'success' : 'neutral'} />,
    onClick: () => setViewing(w),
  }));
  // The warranty that came with the appliance, in the same shape, for its details (no Edit or Remove); its documents
  // are the appliance's warranty documents
  const sampleWarranty: Warranty | null = warranty
    ? {
        id: 'sample',
        type: warranty.meta.startsWith('Manufacturer') ? 'Manufacturer – Standard' : warranty.meta.split(' · ')[0],
        provider: warranty.title,
        start: '',
        length: '',
        coverage: [],
        policy: '',
        terms: '',
        docs: (details?.documents ?? []).filter((d) => d.tag === 'Warranty').map((d) => d.title),
        files: [],
        links: [],
      }
    : null;
  const warrantyTable = warranty || warranties.length
    ? (() => {
        const [kind, ends] = warranty ? warranty.meta.split(' · ') : ['', ''];
        return itemTable(
          ['Warranty', 'Ends', 'Status'],
          [
            ...ownWarrantyRows,
            ...(!warranty ? [] : [{
              key: warranty.title,
              icon: <Icon name="shield" size={24} />,
              title: warranty.title,
              sub: kind,
              cells: [ends.replace(/^(ends|ended) /, '').replace(/^./, (c) => c.toUpperCase())],
              mobileSub: warranty.meta,
              pill: <StatusPill label={warranty.tag} tone={warranty.tag === 'Active' ? 'success' : 'neutral'} />,
              onClick: () => setViewing(sampleWarranty!),
            }]),
          ],
        );
      })()
    : empty('No warranty added for this item.');
  const warrantyBody = (
    <div className="hc-c23-docs">
      {warrantyTable}
      <Button variant="primary" size="small" leadingIcon="plus" onClick={() => setWarrantyDialog('new')}>
        Add Warranty
      </Button>
    </div>
  );

  // Documents: the document (where it's from and its date under it), its type
  // Review change: "Add a document" under the list (or under "No documents…") opens the Documents page's Add a document
  // dialog with Linked to set to this item; what's added goes at the top and is kept for the tab (item extras)
  // Review change: plus the documents linked to this item (or one of its jobs) with Add Document's Link To, newest first
  useLinkedDocsChanged();
  const docs = [...docsLinkedToItem(fresh, item.id).map(asDocRow), ...addedDocs, ...(details?.documents ?? [])];
  const docsTable = docs.length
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
  const docsBody = (
    <div className="hc-c23-docs">
      {docsTable}
      <Button variant="primary" size="small" leadingIcon="plus" onClick={() => setAddingDoc(true)}>
        Add Document
      </Button>
    </div>
  );
  const docDialog = addingDoc && (
    <AddDocumentDialog
      links={[{ kind: 'item', id: item.id, label: item.name }]}
      onCancel={() => setAddingDoc(false)}
      onAdd={() => setAddingDoc(false)}
    />
  );
  const viewingSample = viewing?.id === 'sample';
  const warrantyPopup = viewing ? (
    <WarrantyDetailsDialog
      warranty={viewing}
      ends={viewingSample && warranty ? warranty.meta.split(' · ')[1].replace(/^(ends|ended) /, '') : warrantyEnds(viewing)}
      active={viewingSample && warranty ? warranty.tag === 'Active' : warrantyActive(viewing)}
      onEdit={viewingSample ? undefined : () => {
        setWarrantyDialog(viewing);
        setViewing(null);
      }}
      onRemove={viewingSample ? undefined : () => {
        saveWarranties(warranties.filter((x) => x.id !== viewing.id), `Removed the ${viewing.provider} warranty`);
        setViewing(null);
      }}
      onClose={() => setViewing(null)}
    />
  ) : warrantyDialog && (
    <AddWarrantyDialog
      warranty={warrantyDialog === 'new' ? undefined : warrantyDialog}
      itemName={item.name}
      docOptions={docs.map((d) => d.title)}
      onCancel={() => setWarrantyDialog(null)}
      onSave={(w) => {
        saveWarranties(
          warrantyDialog === 'new' ? [w, ...warranties] : warranties.map((x) => (x.id === w.id ? w : x)),
          warrantyDialog === 'new' ? `Added a warranty from ${w.provider}` : `Updated the ${w.provider} warranty`,
        );
        // A change goes back to its details
        if (warrantyDialog !== 'new') setViewing(w);
      }}
      onRemove={() => warrantyDialog !== 'new' && saveWarranties(warranties.filter((x) => x.id !== warrantyDialog.id), `Removed the ${warrantyDialog.provider} warranty`)}
    />
  );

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
          onClick: (t.id ?? planTaskId(item.name, t.title))
            ? () => flow.go('C12', `?task=${t.id ?? planTaskId(item.name, t.title)}&item=${item.id}${fromList ? '&items=1' : ''}`)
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
  const panel: Record<Exclude<Tab, 'Overview'>, ReactNode> = {
    History: historyBody,
    Warranty: warrantyBody,
    Documents: docsBody,
    Tasks: tasksBody,
    'Live Data': devicesBody,
  };

  // Review change: the tabs sit at the top (the same tabs as a property's or a room's page), Overview first; each tab's
  // content is its own card under them (they were chips inside one card next to the details)
  const tabRow = (
    <div className="hc-c79-tabs hc-c23-tabs" role="tablist" aria-label="Sections" onKeyDown={onTabKey}>
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          id={tabId(t)}
          role="tab"
          className={tab === t ? 'hc-c79-tab is-selected' : 'hc-c79-tab'}
          aria-selected={tab === t}
          aria-controls="hc-c23-panel"
          tabIndex={tab === t ? 0 : -1}
          onClick={() => setTab(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
  // Review change: the newest active warranty the homeowner added, else the sample one
  const ownActive = warranties.find(warrantyActive);
  const warrantyLine = ownActive ? `${ownActive.provider} · ends ${warrantyEnds(ownActive)}` : warranty ? `${warranty.title} · ${warranty.meta.split(' · ')[1]}` : 'Not added';

  // Review change: Location is a dropdown of only the rooms the homeowner has added on Rooms and materials (was every
  // place: the sample rooms, Outside, Whole home), as on Add an item. It starts on the item's room when that's one of them
  // ("Kitchen", or the room in "Garage wall"), else empty; with no rooms yet it's greyed out with a link to add them.
  const homeRooms = loadRooms(fresh).map((r) => r.name);
  const locationValue =
    homeRooms.find((r) => r === facts.location) ??
    homeRooms.find((r) => itemRooms(item).includes(r) || facts.location.toLowerCase().includes(r.toLowerCase())) ??
    '';
  const noRooms = homeRooms.length === 0;
  // Phone (review change): a Location row too, between Age and Ask the agent; its Edit shows this dropdown and a pick closes it
  const locationSelect = (label: string, onPicked?: () => void) => (
    <Select
      label={label}
      placeholder={noRooms ? 'No rooms yet' : 'Choose a room'}
      options={homeRooms.map((p) => ({ value: p, label: p }))}
      disabled={noRooms}
      helper={
        noRooms ? (
          <>
            Add your rooms first on{' '}
            <a className="hc-link" href={homeTab('rooms')} onClick={(e) => { e.preventDefault(); navigate(homeTab('rooms')); }}>
              this property's Rooms tab
            </a>
            .
          </>
        ) : undefined
      }
      value={locationValue}
      onValueChange={(v) => {
        setFacts((f) => ({ ...f, location: v }));
        onPicked?.();
      }}
    />
  );
  const field = (key: keyof typeof facts, label: string) =>
    editing === key && key === 'installed' ? (
      installedPicker(true)
    ) : editing === key && key === 'location' ? (
      <div className="hc-c23-edit" key={key}>
        {locationSelect(label, () => setEditing(null))}
      </div>
    ) : editing === key ? (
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
      // Review change: a pencil (was the word Edit), like the web pop-up's
      <DetailRow key={key} label={label} value={facts[key]} onAction={() => setEditing(key)} actionIcon />
    );

  if (device === 'mobile') {
    // Review change: Overview is the details (tap a row to change it), then the photo
    const overview = (
      <Card className="hc-c23-overview" padding="large" gap={1}>
        {field('model', 'Model')}
        {field('serial', 'Serial')}
        {field('installed', 'Installed')}
        {field('age', 'Age')}
        {field('life', 'Expected life')}
        {field('location', 'Location')}
        <DetailRow label="Warranty" value={warrantyLine} />
        <PhotoDrop label="Photo of the unit" height={140} compact value={extras.photo} onChange={savePhoto} />
      </Card>
    );
    return (
      <MobileShell header={{ title: item.name }} tab="home">
        {/* In the pop-up (no app bar) the name heads it, with Ask Agent next to it */}
        <div className="hc-c23-head">
          <h2 id="hc-item-dialog-title" className="hc-h3">
            {item.name}
          </h2>
          <Button variant="secondary" size="small" leadingIcon="agent" onClick={askAgent} disabled={agentPaused} title={agentPaused ? AGENT_PAUSED : undefined}>
            Ask Agent
          </Button>
        </div>
        {tabRow}
        <div id="hc-c23-panel" className="hc-c23-tabpanel" role="tabpanel" aria-labelledby={tabId(tab)}>
          {tab === 'Overview' ? overview : <Card className="hc-c23-panel" padding="large" gap={1}>{panel[tab]}</Card>}
        </div>
        {docDialog}
        {warrantyPopup}
      </MobileShell>
    );
  }

  const webField = (key: keyof typeof facts, label: string) =>
    webEdit && key === 'location' ? (
      <div className="hc-c23-edit" key={key}>
        {locationSelect(label)}
      </div>
    ) : webEdit && key === 'installed' ? (
      installedPicker(false)
    ) : webEdit ? (
      <div className="hc-c23-edit" key={key}>
        <Input label={label} value={facts[key]} onValueChange={(v) => setFacts((f) => ({ ...f, [key]: v }))} />
      </div>
    ) : (
      <DetailRow key={key} label={label} value={facts[key]} />
    );

  // Review change: Overview: the details on the left (two to a row), the photo on the right
  const overview = (
    <Card className="hc-c23-overview" padding="large" gap={3}>
      <div className="hc-c23-facts">
        {webField('model', 'Brand and model')}
        {webField('serial', 'Serial')}
        {webField('installed', 'Installed')}
        {webField('age', 'Age')}
        {webField('life', 'Expected life')}
        {webField('location', 'Location')}
        <DetailRow label="Warranty" value={warrantyLine} />
      </div>
      <PhotoDrop label="Photo of the unit" height={220} value={extras.photo} onChange={savePhoto} />
    </Card>
  );
  // Review change: Edit is a pencil (a tick while editing, which ends it); it opens Overview if another tab is showing
  const toggleEdit = () => {
    setTab('Overview');
    setWebEdit((e) => !e);
  };

  return (
    <WebShell nav="home">
      <div className="hc-web">
        {/* Review change: in the pop-up there's no breadcrumb or back link (× closes it), and the name is its title */}
        <div className="hc-c23-head">
          <h2 id="hc-item-dialog-title" className="hc-h2">
            {item.name}
          </h2>
          <button
            type="button"
            className="hc-c23-icon-btn hc-focus-ring"
            onClick={toggleEdit}
            aria-label={webEdit ? 'Done editing' : `Edit ${item.name}`}
            title={webEdit ? 'Done' : 'Edit'}
            aria-pressed={webEdit}
          >
            <Icon name={webEdit ? 'check' : 'edit'} size={20} />
          </button>
          <span className="hc-c23-head__spacer" />
          {/* Review change: Ask Agent (was Ask the agent) opens the agent with this item's details filled in */}
          {/* Review change: secondary, with the side menu's Agent icon */}
          <Button variant="secondary" leadingIcon="agent" onClick={askAgent} disabled={agentPaused} title={agentPaused ? AGENT_PAUSED : undefined}>
            Ask Agent
          </Button>
        </div>
        {tabRow}
        <div id="hc-c23-panel" className="hc-c23-tabpanel" role="tabpanel" aria-labelledby={tabId(tab)}>
          {tab === 'Overview' ? overview : <div className="hc-c23-panel">{panel[tab]}</div>}
        </div>
      </div>
      {docDialog}
      {warrantyPopup}
    </WebShell>
  );
}
