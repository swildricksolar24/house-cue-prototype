import { isValidElement, useState, type KeyboardEvent, type ReactNode } from 'react';
import { logActivity } from '../../prototype/activityLog';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { homeTab, itemPath, propertiesPath, roomPath, usePropertyCrumbs } from './_home-links';
import { taskOrigin } from './_finding-pros';
import { ItemSteps } from './_item-dialog';
import { NotesPopup, RecordNotes } from './_record-notes';
import { Button } from '../../../components/Button/Button';
import { DatePicker, fromIsoDate } from '../../../components/DatePicker/DatePicker';
import { Input } from '../../../components/Input/Input';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Select } from '../../../components/Select/Select';
import { homeItems, itemRooms } from '../../data/sample';
import { BRANDS, ITEM_TYPES } from './_appliance-options';
import { accountState, itemDetails, type HistoryKind, type ItemHistory, type ItemRow as DocRow } from './_item-details';
import { TaskIcon } from './_task-icon';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { itemsInRoomOf, loadRooms } from './_rooms';
import { PhotoDrop } from './_photo-drop';
import { AddDocumentDialog } from './_c24-add-document';
import { AddWarrantyDialog, WarrantyDetailsDialog } from './_add-warranty-dialog';
import { fromSampleWarranty, warrantyActive, warrantyEnds, warrantySummary, type Warranty } from './_warranties';
import { asDocRow, docsLinkedToItem, useLinkedDocsChanged } from './_linked-docs';
import { findItem, homeItemsFor, isAddedItem, listOrder, loadItemExtras, saveItemExtras } from './_items';
import { planTaskId, savedItemTasks } from './_saved-tasks';
import { RecordDialog, type RecordView } from './_record-dialog';
import { DocumentDialog, useDocBulk, type DocView } from './_document-dialog';
import { applyDocEdits, useDocEditsChanged } from './_doc-edits';
import { DocumentsTable } from './_documents-table';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { OWNER_STAGE_LABEL, OWNER_STAGE_TONE, shortIso } from './_owner-jobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { SectionSwitcher } from '../../shells/SectionSwitcher';
import { SwipeSections } from '../../shells/SwipeSections';
import { WebShell } from '../../shells/WebShell';
import { ConversationsList } from '../../messages/ConversationsList';
import { convosForItem, useMessagesChanged } from '../../messages/store';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { FormDialog } from '../../shells/EditDialog';
import './C40-my-jobs.css';
import './C79-portfolio-dashboard.css';
import './C95-home.css';
import './C23-system-detail.css';
import { DataTable, TableAddButton } from '../../../components/DataTable/DataTable';
import { AddTaskDialog } from './_task-dialogs';
import { dayLabel, shownDue, useTasks, type Task } from './_tasks';

// Review change: Overview first (the item's details and photo), then the rest
// Review change: Upcoming (was Tasks): the appliance's upkeep from the plan and its open projects
type Tab = 'Overview' | 'History' | 'Warranty' | 'Documents' | 'Conversations' | 'Upcoming' | 'Live Data';

/** Review change: the brand in "<brand> <model>" (a known brand, else the first word), and the model without it */
const brandOf = (full: string) => BRANDS.find((b) => b !== 'Other' && (full === b || full.startsWith(`${b} `))) ?? full.split(' ')[0] ?? '';
const withoutBrand = (full: string, brand: string) => (brand && (full === brand || full.startsWith(`${brand} `)) ? full.slice(brand.length).trim() : full);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FACT_LABELS = { type: 'Appliance Type', brand: 'Brand', model: 'Model', serial: 'Serial', location: 'Location', manufactured: 'Manufactured Date', installed: 'Installation Date', life: 'Expected Life' } as const;

const KIND_TONE: Record<HistoryKind, StatusTone> = { Project: 'info', Task: 'success', 'Check-up': 'neutral' };

/**
 * C23 System detail (AC / heat pump) — Figma mobile 216:15205, web 216:16933 (J1 Home record step 3). No state frames on B2.
 * Review change: shows the item from ?item=<id> (data/sample.ts homeItems, opened from the Systems and appliances list,
 * C05 ?view=items); with no item it's the AC as before. Each item's history, warranty, documents and devices come from
 * _item-details.ts.
 * Opened from the list (&from=items) the back link returns to it, otherwise to Home.
 * Review change: an appliance is its own page under the property (was a pop-up on the Appliances tab), so its sections
 * can grow: the property's side menu (Appliances highlighted, or Rooms when opened from a room), a breadcrumb
 * (Properties / <property> / Appliances / <appliance>, or … / Rooms / <room> / <appliance>, or Appliances / <appliance>
 * from all properties' Appliances), the tabs, then Previous and Next through the list it was opened from (?from=room&room=,
 * ?from=all; _home-links.ts itemPath).
 */
export default function SystemDetail(props: ScreenProps) {
  const [params] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  // key: another appliance (Previous, Next) starts on its own Overview
  return <ItemPage key={findItem(params.get('item'), fresh).id} {...props} />;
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
  // empty lines. They used to see the demo homeowner's unit (e.g. Trane XR14, serial XR14-1187-2291, installed 2011 ·
  // 14 years, the Zephyrline HVAC tune-up in History).
  const details = fresh ? undefined : itemDetails[item.id];
  // Review change: it's always the pop-up on My Home's Appliances tab now (it had a back link to a room, Systems and
  // appliances or the Dashboard), so the pages it opens (the agent, a task) lead back there
  const fromList = true;
  const navigate = useNavigate();
  // Review change: the breadcrumb names the property by its street address
  const propertyAddress = usePropertyAddress();
  const crumbs = usePropertyCrumbs();
  // Review change: a saved item's Tasks are its care tasks from the plan (_saved-tasks.ts); each opens its own task
  const upcoming: { title: string; meta: string; tag: string; id?: string }[] = isAddedItem(item)
    ? savedItemTasks(fresh)
        .filter((s) => s.item.id === item.id)
        .map((s) => ({ id: s.id, title: s.detail.title, meta: `Due ${s.detail.due.split(' · ')[0]}`, tag: s.detail.kind }))
    : fresh
      ? []
      : (item.tasks ?? []);
  // Review change: your own tasks, reminders and follow-ups for this appliance (the Tasks store, `system`) show on
  // Upcoming after its open projects; Add Task there starts on this appliance
  const [addingTask, setAddingTask] = useState(false);
  const { tasks: allTasks } = useTasks();
  const ownTasks = allTasks.filter((t) => t.type !== 'Upkeep' && !t.off && t.system.toLowerCase() === item.name.toLowerCase());
  // Review change: ?itab= opens a tab other than Overview (a room's Documents tab opens the item's Documents)
  const [tab, setTab] = useState<Tab>(() => (['History', 'Warranty', 'Documents', 'Conversations', 'Upcoming', 'Live Data'] as Tab[]).find((t) => t.toLowerCase().replace(' ', '-') === (params.get('itab') === 'tasks' ? 'upcoming' : params.get('itab'))) ?? 'Overview');
  // Review change: the photo, dates and details set here are kept for the tab (_items.ts item extras)
  const extras = loadItemExtras(fresh, item.id);
  // Review change: Overview's fields, in this order: Brand, Model, Serial, Manufactured Date (its age in brackets),
  // Installation Date, Expected Life (where it comes from in brackets), Warranty (Active until … / Inactive, expired …)
  // and Location. Brand and Model are apart (were one "Brand and model" row) and Age is gone (the manufactured date shows
  // it). The sample items' brand, model and dates are in _item-details.ts.
  const yearsOld = (year: number) => {
    const n = 2025 - year;
    return n <= 0 ? 'Under a year old' : `${n} ${n === 1 ? 'year' : 'years'} old`;
  };
  const full = blankFacts || item.model === 'Not added' ? '' : item.model;
  const firstBrand = blankFacts ? '' : (extras.brand ?? details?.brand ?? brandOf(full));
  const firstModel = extras.brand === undefined && extras.model === undefined && details?.model ? details.model : withoutBrand(full, firstBrand);
  // Review change: Overview works like a property's Details: every fact is a field, saved as it's changed (Enter or
  // leaving a text field; a pick or a date at once), with Undo stepping back through this visit's changes. Kept with the
  // item (item extras): a new type renames it everywhere; Brand and Model are also kept as the lists' model ("Rheem
  // Performance 50"); an Expected Life you type is yours (else it's the Care Library's).
  type Facts = { type: string; brand: string; model: string; serial: string; location: string; manufactured: string; installed: string; life: string; lifeMine: boolean };
  const real = (v: string | number | undefined | null) => (v === undefined || v === null || v === '' || v === 'Not added' || v === 'Not known' ? '' : String(v));
  /** The sample's "Mar 2019" (or a year) as a date the calendar can show: the 1st of that month */
  const toIso = (v: string | number | undefined) => {
    const s = String(v ?? '');
    const m = /^([A-Z][a-z]{2}) (\d{4})$/.exec(s);
    const at = m ? MONTHS.indexOf(m[1]) : -1;
    if (m && at >= 0) return `${m[2]}-${String(at + 1).padStart(2, '0')}-01`;
    return /^\d{4}$/.test(s) ? `${s}-01-01` : '';
  };
  // Location: only the rooms added on the property's Rooms tab; it starts on the item's room when that's one of them
  const homeRooms = loadRooms(fresh).map((r) => r.name);
  const firstLocation = blankFacts
    ? ''
    : (homeRooms.find((r) => r === item.where) ?? homeRooms.find((r) => itemRooms(item).includes(r) || item.where.toLowerCase().includes(r.toLowerCase())) ?? '');
  const [saved, setSaved] = useState<Facts>(() => ({
    type: item.name,
    brand: real(firstBrand),
    model: real(firstModel),
    serial: real(extras.serial ?? details?.serial ?? item.serial),
    location: firstLocation,
    manufactured: extras.manufacturedOn ?? (blankFacts ? '' : toIso(details?.manufactured)),
    installed: extras.installedOn ?? (blankFacts ? '' : toIso(details?.installed ?? item.installed)),
    life: real(item.life.replace(/\s*\(Care Library\)$/, '')),
    lifeMine: extras.life !== undefined,
  }));
  const [facts, setFacts] = useState<Facts>(saved);
  const [changes, setChanges] = useState<{ label: string; before: Facts }[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const typeName = saved.type;
  /** Keeps what differs between `f` and `was` (item extras) */
  const store = (f: Facts, was: Facts) =>
    saveItemExtras(fresh, item.id, {
      ...(f.type !== was.type && { name: f.type }),
      ...((f.brand !== was.brand || f.model !== was.model) && { brand: f.brand, model: [f.brand, f.model].filter(Boolean).join(' ') || 'Not added' }),
      ...(f.serial !== was.serial && { serial: f.serial || 'Not added' }),
      ...(f.location !== was.location && { where: f.location || 'Not added' }),
      ...(f.manufactured !== was.manufactured && { manufacturedOn: f.manufactured }),
      ...(f.installed !== was.installed && { installedOn: f.installed }),
      ...((f.life !== was.life || f.lifeMine !== was.lifeMine) && { life: f.lifeMine ? f.life || 'Not known' : undefined }),
    });
  /** Saves `next` if it differs from what's saved, and adds the change to the Undo list */
  const commit = (next: Facts) => {
    const n: Facts = { ...next, brand: next.brand.trim(), model: next.model.trim(), serial: next.serial.trim(), life: next.life.trim() };
    const changed = (Object.keys(FACT_LABELS) as (keyof typeof FACT_LABELS)[]).filter((k) => n[k] !== saved[k]);
    if (!changed.length) return setFacts(n);
    if (changed.includes('life')) n.lifeMine = true;
    const label = changed.map((k) => FACT_LABELS[k]).join(', ');
    store(n, saved);
    setChanges((c) => [...c, { label, before: saved }].slice(-50));
    setSaved(n);
    setFacts(n);
    setNote(`${label} saved`);
    logActivity({ category: 'home', title: `Changed ${label}`, detail: `${n.type} · ${propertyAddress}` });
  };
  const undo = () => {
    const last = changes[changes.length - 1];
    if (!last) return;
    store(last.before, saved);
    setChanges((c) => c.slice(0, -1));
    setSaved(last.before);
    setFacts(last.before);
    setNote(`${last.label} undone`);
    logActivity({ category: 'home', title: `Undid a change to ${last.label}`, detail: `${last.before.type} · ${propertyAddress}` });
  };
  /** A text field: typing changes it; Enter or leaving the field saves it */
  const text = (key: 'brand' | 'model' | 'serial' | 'life') => ({
    value: facts[key],
    onValueChange: (v: string) => setFacts((f) => ({ ...f, [key]: v })),
    onBlur: () => commit(facts),
  });
  const addedDocs: DocRow[] = extras.docs ?? [];
  const [addingDoc, setAddingDoc] = useState(false);
  const [docView, setDocView] = useState<DocView | null>(null);
  const savePhoto = (photo: string | null) => saveItemExtras(fresh, item.id, { photo: photo ?? undefined });
  const typeOptions = [...new Set([...ITEM_TYPES, homeItems.find((i) => i.id === item.id)?.name ?? '', typeName])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  // Review change: the tabs head the pop-up, the same on web and phone (Live data was web only)
  // Review change: Upcoming right after Overview (what's next), then History, Warranty, Documents, Conversations (the
  // chats with pros linked to this item, messages/ConversationsList.tsx) and Live Data
  const tabs: Tab[] = ['Overview', 'Upcoming', 'History', 'Warranty', 'Documents', 'Conversations', 'Live Data'];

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
  type ItemRow = { key: string; icon: ReactNode; title: string; sub?: string; cells: ReactNode[]; mobileSub: string; pill: ReactNode; onClick?: () => void; date?: string };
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
  // Review change: through the shared DataTable: search, sort by any column, filter (Done by, Account and the status
  // column) and drag columns into another order; on the phone the same rows as a list, with search, filter and Sort by
  const textOf = (n: ReactNode) => (typeof n === 'string' || typeof n === 'number' ? n : undefined);
  const pillLabel = (n: ReactNode) => (isValidElement<{ label?: string }>(n) ? n.props.label : undefined);
  const FILTER_COLS = ['Done by', 'Account'];
  // Review change: one line over each table: Search, Filter and Sort icons, then the tab's Add button (compactTools)
  const itemTable = (cols: string[], rows: ItemRow[], add?: ReactNode) => (
    <DataTable<ItemRow>
      compactTools
      actions={add}
      id={`item-${cols[0].toLowerCase()}`}
      label={cols[0] === 'What' ? 'history' : cols[0] === 'Upcoming' ? 'upcoming items' : `${cols[0].toLowerCase()}s`}
      layout={device === 'mobile' ? 'list' : 'table'}
      rows={rows}
      rowKey={(r) => r.key}
      onRowClick={rows.some((r) => r.onClick) ? (r) => r.onClick?.() : undefined}
      searchText={(r) => [r.sub, r.mobileSub].join(' ')}
      wrapClassName="hc-c40-table-wrap"
      tableClassName={`hc-c40-table hc-c23-table hc-c23-table--cols-${cols.length}`}
      columns={[
        {
          key: 'name',
          label: cols[0],
          rowHeader: true,
          value: (r) => r.title,
          render: (r) => (
            <div className="hc-c40-job-cell">
              {tile(r.icon)}
              <div className="hc-c40-job">
                <span>{r.title}</span>
                {r.sub && <span className="hc-small hc-muted">{r.sub}</span>}
              </div>
            </div>
          ),
        },
        ...cols.slice(1, -1).map((label, i) => ({
          key: label.toLowerCase().replace(/\s+/g, '-'),
          label,
          filter: FILTER_COLS.includes(label),
          value: (r: ItemRow) => textOf(r.cells[i]),
          render: (r: ItemRow) => r.cells[i],
        })),
        { key: 'status', label: cols[cols.length - 1], filter: true, value: (r) => pillLabel(r.pill), render: (r) => r.pill },
        // Review change: History rows have a date under the title; a hidden Date column lets Sort order by it (newest or
        // oldest first), not only by what was done. Words that aren't a date ("Today · on site") count as newest
        ...(rows.some((r) => r.date) ? [{ key: 'date', label: 'Date', hidden: true, orderLabels: ['Oldest first', 'Newest first'] as [string, string], sortFirst: -1 as const, render: (r: ItemRow) => r.date, value: (r: ItemRow) => r.date, sortValue: (r: ItemRow) => (r.date ? Date.parse(r.date) || Number.MAX_SAFE_INTEGER : null) }] : []),
      ]}
      renderList={(shown) => (
        <div className="hc-c40-tenant-list">
          {shown.map((r) => (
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
      )}
    />
  );
  const empty = (text: string) => <p className="hc-medium hc-muted">{text}</p>;
  // With nothing yet, the same line with just the Add button, then why it's empty
  const emptyWith = (text: string, add: ReactNode) => (
    <div className="hc-dt hc-dt--compact">
      <div className="hc-dt__tools">
        <span className="hc-dt__spacer" />
        <div className="hc-dt__actions">{add}</div>
      </div>
      {empty(text)}
    </div>
  );
  const addButton = (label: string, onClick: () => void) => <TableAddButton label={label} onClick={onClick} compact={device === 'mobile'} />;
  const more = (label: string, code: string) => (
    <button type="button" className="hc-c23-link hc-focus-ring" onClick={() => flow.go(code)}>
      {label} ›
    </button>
  );

  // History: what was done (date and note under it), who did it, the cost, Job / Task / Check-up
  // Review change: an Upcoming or History row opens its details in a pop-up over this one (_record-dialog.tsx)
  const [record, setRecord] = useState<RecordView | null>(null);
  const recordPopup = record && <RecordDialog record={record} onClose={() => setRecord(null)} />;
  const history = details?.history ?? [];
  const historyBody = history.length
    ? itemTable(
        ['What', 'Done by', 'Cost', 'Type'],
        history.map((h: ItemHistory) => ({
          key: h.title,
          icon: h.kind === 'Project' ? <TaskIcon kind="wrench" /> : <Icon name={h.kind === 'Task' ? 'tasks' : 'visibility'} size={24} />,
          title: h.title,
          sub: h.note ? `${h.date} · ${h.note}` : h.date,
          date: h.date,
          cells: [h.by, h.cost ?? '—'],
          mobileSub: [h.date, h.by, h.cost].filter(Boolean).join(' · '),
          pill: <StatusPill label={h.kind} tone={KIND_TONE[h.kind]} />,
          onClick: () => setRecord({ kind: 'history', entry: h, for: typeName, itemId: item.id }),
        })),
      )
    : empty('Nothing logged yet. Projects, tasks and check-ups for this item show up here.');

  // Warranty: who gives it (the kind of cover under it), when it ends, Active / Expired
  // Review change: Add Warranty adds the homeowner's own (type, provider, length, coverage, terms, documents, files and
  // web links; _add-warranty-dialog.tsx), listed first and kept with the item; one opens in the same pop-up to change
  // or remove it
  // Review change: every warranty can be changed or removed, expired or not, including the one that came with the
  // appliance (_item-details.ts): changed, it's kept with the homeowner's own (id "sample") in its place; removed, it's
  // gone for the tab (item extras sampleWarrantyRemoved). Its status comes from its dates, like the homeowner's own.
  const [warranties, setWarranties] = useState<Warranty[]>(extras.warranties ?? []);
  const [sampleRemoved, setSampleRemoved] = useState(!!extras.sampleWarrantyRemoved);
  const warranty = sampleRemoved || warranties.some((w) => w.id === 'sample') ? undefined : details?.warranty;
  const [warrantyDialog, setWarrantyDialog] = useState<Warranty | 'new' | null>(null);
  // Review change: a warranty row opens its details (Edit Warranty there opens the form)
  const [viewing, setViewing] = useState<Warranty | null>(null);
  // Review change: Remove asks first (it can't be undone); Cancel leaves the pop-up it came from open
  const [confirmRemove, setConfirmRemove] = useState<Warranty | null>(null);
  const saveWarranties = (next: Warranty[], title: string) => {
    setWarranties(next);
    saveItemExtras(fresh, item.id, { warranties: next });
    logActivity({ category: 'home', title, detail: item.name });
    setWarrantyDialog(null);
  };
  const removeWarranty = (w: Warranty) => {
    if (w.id === 'sample') {
      setSampleRemoved(true);
      saveItemExtras(fresh, item.id, { sampleWarrantyRemoved: true });
    }
    saveWarranties(warranties.filter((x) => x.id !== w.id), `Removed the ${w.provider} warranty`);
    setViewing(null);
    setConfirmRemove(null);
  };
  // The warranty that came with the appliance, in the same shape as the homeowner's own: its kind of cover becomes the
  // type (Workmanship → Installer) or the terms (a part, e.g. Compressor), its end month the end date (the month's last
  // day); its documents are the appliance's warranty documents
  const sampleWarranty: Warranty | null = warranty ? fromSampleWarranty(warranty, applyDocEdits(details?.documents ?? []).filter((d) => d.tag === 'Warranty').map((d) => d.title)) : null;
  const allWarranties = [...warranties, ...(sampleWarranty ? [sampleWarranty] : [])];
  const addWarranty = addButton('Add Warranty', () => setWarrantyDialog('new'));
  const warrantyBody = allWarranties.length
    ? itemTable(
        ['Warranty', 'Ends', 'Status'],
        allWarranties.map((w) => ({
          key: w.id,
          icon: <Icon name="shield" size={24} />,
          title: w.provider,
          sub: warrantySummary(w),
          cells: [warrantyEnds(w)],
          mobileSub: `${warrantySummary(w)} · ends ${warrantyEnds(w)}`,
          pill: <StatusPill label={warrantyActive(w) ? 'Active' : 'Expired'} tone={warrantyActive(w) ? 'success' : 'neutral'} />,
          onClick: () => setViewing(w),
        })),
        addWarranty,
      )
    : emptyWith('No warranty added for this item.', addWarranty);

  // Documents: the document (where it's from and its date under it), its type
  // Review change: "Add a document" under the list (or under "No documents…") opens the Documents page's Add a document
  // dialog with Linked to set to this item; what's added goes at the top and is kept for the tab (item extras)
  // Review change: plus the documents linked to this item (or one of its jobs) with Add Document's Link To, newest first
  useLinkedDocsChanged();
  // Review change: less the deleted documents, with the changed ones renamed or retyped (_doc-edits.ts)
  useDocEditsChanged();
  const docs = applyDocEdits([...docsLinkedToItem(fresh, item.id).map(asDocRow), ...addedDocs, ...(details?.documents ?? [])]);
  const docViewOf = (d: (typeof docs)[number]): DocView => ({ id: 'id' in d && typeof d.id === 'string' ? d.id : `${item.id}-${d.title}`, title: d.title, tag: d.tag, tone: d.tone as StatusTone, for: typeName, meta: d.meta, editKey: d.editKey });
  const docViews = docs.map(docViewOf);
  // Review change: the pop-up's Previous and Next go through this appliance's documents in the order the table shows them
  const [docOrder, setDocOrder] = useState<string[]>([]);
  const docSiblings = docOrder.length ? docOrder.flatMap((id) => docViews.filter((v) => v.id === id)) : docViews;
  // Review change: multi-select with bulk Download and Share, as on Documents
  const docBulk = useDocBulk();
  // Review change: the shared documents table (Document, Type, For, Details), as on Documents and a room's Documents
  // (was the pop-up's own table: Document, Type); a row opens the document pop-up over this one
  const addDocument = addButton('Add Document', () => setAddingDoc(true));
  const docsBody = docs.length ? (
    <>
      {docBulk.note}
      <DocumentsTable
        id="item-documents"
        mobile={device === 'mobile'}
        rows={docViews.map((v) => ({ id: v.id, title: v.title, tag: v.tag, tone: v.tone, for: v.for, details: v.meta, meta: v.meta }))}
        onOpen={(r) => setDocView(docViews.find((v) => v.id === r.id) ?? null)}
        onShownChange={(rs) => setDocOrder(rs.map((r) => r.id))}
        bulkActions={(picked, clear) => docBulk.actions(picked.flatMap((r) => docViews.filter((v) => v.id === r.id)), clear)}
        actions={addDocument}
      />
    </>
  ) : (
    emptyWith('No documents for this item yet.', addDocument)
  );
  const docDialog = addingDoc && (
    <AddDocumentDialog
      links={[{ kind: 'item', id: item.id, label: item.name }]}
      onCancel={() => setAddingDoc(false)}
      onAdd={() => setAddingDoc(false)}
    />
  );
  const warrantyPopup = viewing ? (
    <WarrantyDetailsDialog
      warranty={viewing}
      onEdit={() => {
        setWarrantyDialog(viewing);
        setViewing(null);
      }}
      onRemove={() => setConfirmRemove(viewing)}
      // Review change: a file renamed or deleted, a link changed or deleted, or a document unlinked right in the details
      onChange={(w, title) => {
        const known = warranties.some((x) => x.id === w.id);
        saveWarranties(known ? warranties.map((x) => (x.id === w.id ? w : x)) : [w, ...warranties], title);
        setViewing(w);
      }}
      onClose={() => setViewing(null)}
    />
  ) : warrantyDialog && (
    <AddWarrantyDialog
      warranty={warrantyDialog === 'new' ? undefined : warrantyDialog}
      itemName={typeName}
      docOptions={docs.map((d) => d.title)}
      // Review change: Cancel on a warranty being changed goes back to its details (a new one just closes)
      onCancel={() => {
        if (warrantyDialog !== 'new') setViewing(warrantyDialog);
        setWarrantyDialog(null);
      }}
      onSave={(w) => {
        const known = warranties.some((x) => x.id === w.id);
        saveWarranties(
          known ? warranties.map((x) => (x.id === w.id ? w : x)) : [w, ...warranties],
          warrantyDialog === 'new' ? `Added a warranty from ${w.provider}` : `Updated the ${w.provider} warranty`,
        );
        // A change goes back to its details
        if (warrantyDialog !== 'new') setViewing(w);
      }}
      onRemove={warrantyDialog === 'new' ? undefined : () => setConfirmRemove(warrantyDialog)}
    />
  );
  // Over the details or the form, which stay open behind it
  const confirmPopup = confirmRemove && (
    <FormDialog
      title={`Remove the ${confirmRemove.provider} Warranty?`}
      fields={[]}
      values={{}}
      submitLabel="Remove Warranty"
      submitVariant="destructive"
      onSave={() => removeWarranty(confirmRemove)}
      onCancel={() => setConfirmRemove(null)}
    >
      <p className="hc-medium">
        This removes the warranty from your {typeName}, with its details, files and links.{' '}
        <strong>This can’t be undone.</strong>
      </p>
    </FormDialog>
  );
  // Tasks: the task, when it's due, DIY / Pro / Overdue / Check-up; a row opens the task (C12), as before
  // Review change: Upcoming (was Tasks) also lists this appliance's open projects first (a draft, one finding pros or a
  // booked visit; matched on the project's appliance), each opening its project page; then the plan's tasks. Finished
  // projects are on History.
  const { jobs: ownerProjects } = useOwnerJobs();
  const names = [typeName, item.name].map((n) => n.toLowerCase());
  const openProjects = fresh && !isAddedItem(item) ? [] : ownerProjects.filter((j) => j.item && names.includes(j.item.toLowerCase()));
  const projectRows = openProjects.map((j) => ({
    key: j.id,
    icon: <TaskIcon kind="wrench" />,
    title: j.title,
    cells: [j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Finish by ${shortIso(j.needBy)}` : 'Open'],
    mobileSub: j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Finish by ${shortIso(j.needBy)}` : j.stage === 'booked' ? 'Open project' : j.stage === 'draft' ? 'Not sent yet' : 'Open quote',
    pill: <StatusPill label={OWNER_STAGE_LABEL[j.stage]} tone={OWNER_STAGE_TONE[j.stage]} />,
    onClick: () => setRecord({ kind: 'project', job: j, for: typeName }),
  }));
  const TASK_WORD: Record<Task['type'], string> = { 'Your task': 'Task', Reminder: 'Reminder', 'Follow-up': 'Follow-up', Upkeep: 'Task' };
  const ownTaskRows = ownTasks.map((t) => {
    const when = shownDue(t) ? dayLabel(shownDue(t)!) : 'Someday';
    return {
      key: t.id,
      icon: <Icon name={t.type === 'Reminder' ? 'notification' : t.type === 'Follow-up' ? 'chat' : 'tasks'} size={24} />,
      title: t.title,
      sub: TASK_WORD[t.type],
      cells: [when],
      mobileSub: `${TASK_WORD[t.type]} · ${when}`,
      pill: <StatusPill label={t.status} tone={t.tone} />,
      onClick: () => setRecord({ kind: 'task', title: t.title, when, tag: t.status, for: typeName, taskId: t.id }),
    };
  });
  // Review change: Request Quotes and Add Task at the end of Upcoming's search line (Request Quotes as on a room's Upcoming)
  const upcomingAdds = (
    <>
      {addButton('Request Quotes', () => flow.go('C13', `?from=jobs&item=${encodeURIComponent(item.id)}`))}
      <TableAddButton label="Add Task" variant="secondary" compactIcon="tasks" onClick={() => setAddingTask(true)} compact={device === 'mobile'} />
    </>
  );
  const taskDialog = addingTask && (
    <AddTaskDialog fresh={fresh} system={item.name} onSaved={() => setAddingTask(false)} onCancel={() => setAddingTask(false)} />
  );
  const tasksBody = upcoming.length || projectRows.length || ownTaskRows.length
    ? itemTable(
        ['Upcoming', 'When', 'Type'],
        [...projectRows, ...ownTaskRows, ...upcoming.map((t) => ({
          key: t.title,
          icon: <Icon name="tasks" size={24} />,
          title: t.title,
          cells: [t.meta.replace(/^Due /, '')],
          mobileSub: t.meta,
          pill: <StatusPill label={t.tag} tone={t.tag === 'Overdue' ? 'danger' : 'info'} />,
          // Review change: a row opens that task (was always the HVAC filter task) and the task page knows it came from
          // this item, for its breadcrumb; the garbage disposal's booked pro visit isn't a Plan task, so it doesn't open
          // Review change: opens its details in a pop-up (Open Task there goes to the task page); a booked visit too
          onClick: () =>
            setRecord({ kind: 'task', title: t.title, when: t.meta.replace(/^Due /, ''), tag: t.tag, for: typeName, taskId: t.id ?? planTaskId(item.name, t.title), search: `&item=${item.id}${fromList ? '&items=1' : ''}` }),
        }))],
        upcomingAdds,
      )
    : emptyWith('Nothing coming up. Open projects, your tasks and scheduled upkeep for this appliance show up here.', upcomingAdds);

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

  // Review change: the conversations linked to this item, or to a project or task on it (messages/store.ts)
  useMessagesChanged();
  const itemConvos = convosForItem(item.id, fresh);

  // Review change: no All warranties and claims or Open the document vault links in their tabs
  const panel: Record<Exclude<Tab, 'Overview'>, ReactNode> = {
    History: historyBody,
    Warranty: warrantyBody,
    Documents: docsBody,
    Conversations: <ConversationsList convos={itemConvos} empty="No conversations with pros about this item yet. Quotes you ask for on it show up here." />,
    Upcoming: tasksBody,
    'Live Data': devicesBody,
  };

  // Review change: Upcoming, History, Warranty and Documents show how many rows they hold; Live Data a dot, green
  // when a device is connected and reading (Live), red when not (none, paused or not connected)
  const tabCount: Partial<Record<Tab, number>> = {
    Upcoming: upcoming.length + projectRows.length + ownTaskRows.length,
    History: history.length,
    Warranty: allWarranties.length,
    Documents: docs.length,
    Conversations: itemConvos.length,
  };
  const liveConnected = devices.some((d) => (accountState[d.platform] ?? 'Live') === 'Live');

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
          {tabCount[t] !== undefined && <span className="hc-c79-tab__count">{tabCount[t]}</span>}
          {t === 'Live Data' && (
            <>
              <span className={liveConnected ? 'hc-c23-live-dot hc-c23-live-dot--on' : 'hc-c23-live-dot'} aria-hidden />
              <span className="hc-visually-hidden">{liveConnected ? '(connected)' : '(not connected)'}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
  // Review change: Warranty reads "Active until Jun 2026" ("Active (lifetime)" when it doesn't end), else "Inactive,
  // expired Mar 2021": the first active one (the homeowner's own first), else the newest expired one
  const warrantyLine = (() => {
    const on = allWarranties.find(warrantyActive);
    if (on) {
      const ends = warrantyEnds(on);
      return ends === 'Never' ? 'Active (lifetime)' : ends === '—' ? 'Active' : `Active until ${ends}`;
    }
    return allWarranties[0] ? `Inactive, expired ${warrantyEnds(allWarranties[0])}` : 'Not added';
  })();

  // Review change: Overview as a property's Details: titled cards of fields, edited right there (no Edit pencil), then
  // the Undo row. Appliance (type, room, brand, model, serial), Age and Warranty (dates, expected life, the warranty's
  // status with a link to its tab), Photo.
  const noRooms = homeRooms.length === 0;
  const madeYear = fromIsoDate(facts.manufactured)?.getFullYear();
  const group = (title: string, body: ReactNode) => (
    <Card padding="large" gap={3} className="hc-c95-group">
      <h3 className="hc-large-bold">{title}</h3>
      <div className="hc-c95-grid">{body}</div>
    </Card>
  );
  const lastChange = changes[changes.length - 1];
  const noteTarget = { kind: 'item' as const, id: item.id, name: typeName };
  const overview = (
    <div
      className="hc-c95-stack hc-c23-details"
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        commit(facts);
      }}
    >
      {group(
        'Appliance',
        <>
          <Select label="Appliance Type" placeholder="Choose…" options={typeOptions.map((t) => ({ value: t, label: t }))} value={facts.type} onValueChange={(v) => v && commit({ ...facts, type: v })} />
          <Select
            label="Location"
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
            value={facts.location}
            onValueChange={(v) => commit({ ...facts, location: v })}
          />
          <Input label="Brand" placeholder="e.g. Rheem" {...text('brand')} />
          <Input label="Model" placeholder="e.g. Performance 50" {...text('model')} />
          <Input className="hc-c95-wide" label="Serial" placeholder="On the label on the unit" {...text('serial')} />
        </>,
      )}
      {group(
        'Age and Warranty',
        <>
          <DatePicker
            label="Manufactured Date"
            value={facts.manufactured}
            onValueChange={(iso) => commit({ ...facts, manufactured: iso })}
            helper={madeYear ? yearsOld(madeYear) : undefined}
            years={[1970, 2026]}
          />
          <DatePicker label="Installation Date" value={facts.installed} onValueChange={(iso) => commit({ ...facts, installed: iso })} years={[1970, 2026]} />
          <Input label="Expected Life" placeholder="e.g. 8–12 years" helper={facts.lifeMine ? 'Your entry' : 'From the Care Library'} {...text('life')} />
          <div className="hc-c23-warranty-field">
            <span className="hc-input__label">Warranty</span>
            <span className="hc-medium">{warrantyLine}</span>
            <Button variant="link" size="small" onClick={() => setTab('Warranty')}>
              {allWarranties.length ? 'See Warranty' : 'Add a Warranty'}
            </Button>
          </div>
        </>,
      )}
      {group(
        'Photo',
        <div className="hc-c95-wide">
          <PhotoDrop label="Photo of the unit" height={device === 'mobile' ? 160 : 220} compact={device === 'mobile'} value={extras.photo} onChange={savePhoto} />
        </div>,
      )}
      {(lastChange || note) && (
        <div className="hc-c95-undo">
          <p className="hc-small hc-c95-saved" role="status">
            <Icon name="check" size={16} /> {note ?? 'All changes saved'}
          </p>
          <Button variant="secondary" size="small" onClick={undo} disabled={!lastChange}>
            {lastChange ? `Undo ${lastChange.label}` : 'Undo'}
          </Button>
        </div>
      )}
      {/* Review change: Notes at the end of Overview (_record-notes.tsx); one with Pop-up on shows each time it opens */}
      <RecordNotes target={noteTarget} />
    </div>
  );

  // Review change: where it was opened from: the breadcrumb, Previous and Next, and where the phone's back goes
  const from = params.get('from');
  const pageRoom = from === 'room' ? (loadRooms(fresh).find((r) => r.id === params.get('room')) ?? null) : null;
  const fromAll = from === 'all';
  // Review change: opened from a task (its appliance in Details): Tasks / T-8305 / Water Heater, as a room's appliance is
  // Rooms / Kitchen / Dishwasher; Back returns to the task, and there's no Previous and Next
  const taskBack = from === 'task' ? params.get('back') : null;
  const taskFrom = taskBack ? taskOrigin(new URLSearchParams(taskBack.split('?')[1] ?? '')) : null;
  const listPath = taskBack ? taskBack : pageRoom ? roomPath(pageRoom.id, 'appliances') : fromAll ? `${propertiesPath()}?all=appliances` : homeTab('appliances');
  const stepIds = pageRoom ? itemsInRoomOf(pageRoom, fresh).map((i) => i.id) : listOrder(homeItemsFor(fresh));
  const steps = taskBack ? null : <ItemSteps current={item.id} ids={stepIds} onGo={(id) => navigate(itemPath(id, { room: pageRoom?.id, all: fromAll }), { replace: true })} />;
  const crumb = taskFrom ? (
    <ConsoleBreadcrumb parent={taskFrom.parent} parentTo={taskFrom.parentTo} trail={[...taskFrom.trail, { label: params.get('tref') ?? 'Task', to: taskBack! }]} current={typeName} />
  ) : fromAll ? (
    <ConsoleBreadcrumb parent="Appliances" parentTo={listPath} current={typeName} />
  ) : (
    <ConsoleBreadcrumb
      {...crumbs(propertyAddress, pageRoom ? [{ label: 'Rooms', to: homeTab('rooms') }, { label: pageRoom.name, to: listPath }] : [{ label: 'Appliances', to: listPath }])}
      current={typeName}
    />
  );

  const panelBody = (card: boolean) => (
    <div id="hc-c23-panel" className="hc-c23-tabpanel" role="tabpanel" aria-labelledby={tabId(tab)}>
      {tab === 'Overview' ? overview : card ? <Card className="hc-c23-panel" padding="large" gap={1}>{panel[tab]}</Card> : <div className="hc-c23-panel">{panel[tab]}</div>}
    </div>
  );
  const popups = (
    <>
      {docDialog}
      {taskDialog}
      {warrantyPopup}
      {confirmPopup}
      {recordPopup}
      {docView && <DocumentDialog doc={docView} siblings={docSiblings} onGo={setDocView} onClose={() => setDocView(null)} />}
      {docBulk.dialog}
    </>
  );

  if (device === 'mobile')
    return (
      <MobileShell header={{ title: typeName, onBack: () => navigate(listPath) }} tab="house">
        {/* Review change: the app bar names it; ‹ 2 of 14 › under it, then the tabs (no Ask Agent: the floating agent
            icon is on every page, shells/AskAgent.tsx) */}
        <div className="hc-c23-head">
          {steps}
        </div>
        {/* Review change: one section at a time with ‹ › and a sheet of them all, not a tab row running off the screen */}
        <SectionSwitcher
          sections={tabs.map((t) => ({
            id: t,
            label: t,
            count: tabCount[t],
            extra:
              t === 'Live Data' ? (
                <>
                  <span className={liveConnected ? 'hc-c23-live-dot hc-c23-live-dot--on' : 'hc-c23-live-dot'} aria-hidden />
                  <span className="hc-visually-hidden">{liveConnected ? '(connected)' : '(not connected)'}</span>
                </>
              ) : undefined,
          }))}
          current={tab}
          onPick={(t) => setTab(t as Tab)}
          label={`${typeName} sections`}
          panelId="hc-c23-panel"
        />
        {/* Review change: or swipe the content left and right (shells/SwipeSections.tsx) */}
        <SwipeSections index={tabs.indexOf(tab)} count={tabs.length} onGo={(i) => setTab(tabs[i])}>
          {panelBody(true)}
        </SwipeSections>
        {popups}
        <NotesPopup target={noteTarget} />
      </MobileShell>
    );

  return (
    <WebShell nav={taskFrom ? taskFrom.nav : fromAll ? 'appliances' : 'house'}>
      <div className="hc-web">
        {crumb}
        {/* Review change: ‹ 2 of 14 › by the name (Previous and Next were a bar at the foot); no Ask Agent (the floating
            agent icon is on every page) */}
        <div className="hc-c23-head">
          <h1 className="hc-h2">{typeName}</h1>
          <span className="hc-c23-head__spacer" />
          {steps}
        </div>
        {tabRow}
        {panelBody(false)}
      </div>
      {popups}
      <NotesPopup target={noteTarget} />
    </WebShell>
  );
}
