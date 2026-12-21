import { isValidElement, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { logActivity } from '../../prototype/activityLog';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { homeTab, itemPath, propertiesPath, roomPath } from './_home-links';
import { ItemSteps } from './_item-dialog';
import { Button } from '../../../components/Button/Button';
import { DatePicker, formatIsoDate, fromIsoDate } from '../../../components/DatePicker/DatePicker';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Select } from '../../../components/Select/Select';
import { homeItems, itemRooms } from '../../data/sample';
import { BRANDS, ITEM_TYPES } from './_appliance-options';
import { accountState, itemDetails, type HistoryKind, type ItemHistory, type ItemRow as DocRow } from './_item-details';
import { TaskIcon } from './_task-icon';
import { AGENT_PAUSED, useAgentPaused } from '../../prototype/agentPaused';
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
import { DocumentsTable } from './_documents-table';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { OWNER_STAGE_LABEL, shortIso } from './_owner-jobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { FormDialog } from '../../shells/EditDialog';
import './C40-my-jobs.css';
import './C79-portfolio-dashboard.css';
import './C23-system-detail.css';
import { DataTable } from '../../../components/DataTable/DataTable';

// Review change: Overview first (the item's details and photo), then the rest
// Review change: Upcoming (was Tasks): the appliance's upkeep from the plan and its open projects
type Tab = 'Overview' | 'History' | 'Warranty' | 'Documents' | 'Upcoming' | 'Live Data';

/** Review change: the brand in "<brand> <model>" (a known brand, else the first word), and the model without it */
const brandOf = (full: string) => BRANDS.find((b) => b !== 'Other' && (full === b || full.startsWith(`${b} `))) ?? full.split(' ')[0] ?? '';
const withoutBrand = (full: string, brand: string) => (brand && (full === brand || full.startsWith(`${brand} `)) ? full.slice(brand.length).trim() : full);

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
  // empty lines. They used to see the demo homeowner's unit (e.g. Trane XR14, serial XR14-•••-2291, installed 2011 ·
  // 14 years, the Zephyrline HVAC tune-up in History).
  const details = fresh ? undefined : itemDetails[item.id];
  // Review change: it's always the pop-up on My Home's Appliances tab now (it had a back link to a room, Systems and
  // appliances or the Dashboard), so the pages it opens (the agent, a task) lead back there
  const fromList = true;
  const navigate = useNavigate();
  // Review change: the breadcrumb names the property by its street address
  const propertyAddress = usePropertyAddress();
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
  const [tab, setTab] = useState<Tab>(() => (['History', 'Warranty', 'Documents', 'Upcoming', 'Live Data'] as Tab[]).find((t) => t.toLowerCase().replace(' ', '-') === (params.get('itab') === 'tasks' ? 'upcoming' : params.get('itab'))) ?? 'Overview');
  const [editing, setEditing] = useState<string | null>(null);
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
  const manufacturedText = (iso: string | undefined) => {
    if (iso !== undefined) {
      const d = fromIsoDate(iso);
      return d ? `${formatIsoDate(iso)} (${yearsOld(d.getFullYear())})` : 'Not added';
    }
    const made = details?.manufactured;
    return made ? `${made} (${yearsOld(Number(made.slice(-4)))})` : 'Not added';
  };
  const installedText = (iso: string | undefined) => {
    if (iso !== undefined) return iso ? formatIsoDate(iso) : 'Not added';
    if (blankFacts || !item.installed) return 'Not added';
    return details?.installed.endsWith(String(item.installed)) ? details.installed : String(item.installed);
  };
  const full = blankFacts || item.model === 'Not added' ? '' : item.model;
  const firstBrand = blankFacts ? '' : (extras.brand ?? details?.brand ?? brandOf(full));
  const firstModel = extras.brand === undefined && extras.model === undefined && details?.model ? details.model : withoutBrand(full, firstBrand);
  const [facts, setFacts] = useState({
    brand: firstBrand || 'Not added',
    model: firstModel || 'Not added',
    serial: extras.serial ?? details?.serial ?? item.serial ?? 'Not added',
    manufactured: manufacturedText(extras.manufacturedOn),
    installed: installedText(extras.installedOn),
    // a saved Expected Life is the homeowner's own: its source reads "Your entry" (else "Care Library")
    life: item.life.replace(/\s*\(Care Library\)$/, ''),
    location: blankFacts ? 'Not added' : item.where,
  });
  const [lifeSource, setLifeSource] = useState(extras.life !== undefined ? 'Your entry' : 'Care Library');
  const [webEdit, setWebEdit] = useState(false);
  const addedDocs: DocRow[] = extras.docs ?? [];
  const [addingDoc, setAddingDoc] = useState(false);
  const [docView, setDocView] = useState<DocView | null>(null);
  // Review change: edits to Brand, Model, Serial, Location and Expected Life are kept too (item extras), once the edit
  // ends: web's Done, or the phone row closing (Enter, tapping away, or a room picked). Only what changed is saved; an
  // emptied field reads "Not added". Brand and Model are also kept together as the model the lists show ("Trane XR14").
  const kept = useRef({ brand: facts.brand, model: facts.model, serial: facts.serial, location: facts.location, life: facts.life });
  useEffect(() => {
    if (webEdit || editing) return;
    const tidy = (v: string) => v.trim() || 'Not added';
    const now = { brand: tidy(facts.brand), model: tidy(facts.model), serial: tidy(facts.serial), location: facts.location, life: tidy(facts.life) };
    const was = kept.current;
    const changed = (k: keyof typeof now) => now[k] !== was[k];
    if (!(Object.keys(now) as (keyof typeof now)[]).some(changed)) return;
    const real = (v: string) => (v === 'Not added' ? '' : v);
    saveItemExtras(fresh, item.id, {
      ...((changed('brand') || changed('model')) && {
        brand: real(now.brand),
        model: [real(now.brand), real(now.model)].filter(Boolean).join(' ') || 'Not added',
      }),
      ...(changed('serial') && { serial: now.serial }),
      ...(changed('location') && { where: now.location }),
      ...(changed('life') && { life: now.life }),
    });
    if (changed('life')) setLifeSource('Your entry');
    kept.current = now;
    setFacts((f) => ({ ...f, brand: now.brand, model: now.model, serial: now.serial, life: now.life }));
  }, [webEdit, editing, facts.brand, facts.model, facts.serial, facts.location, facts.life, fresh, item.id]);
  // Review change: Manufactured Date and Installation Date are picked on a calendar: it opens on January of the year
  // known for it, with a year dropdown. Web: in Edit; phone: tap the row.
  type DateKey = 'manufactured' | 'installed';
  const [dates, setDates] = useState<Record<DateKey, string>>({ manufactured: extras.manufacturedOn ?? '', installed: extras.installedOn ?? '' });
  const pickDate = (key: DateKey, iso: string) => {
    setDates((d) => ({ ...d, [key]: iso }));
    saveItemExtras(fresh, item.id, key === 'installed' ? { installedOn: iso } : { manufacturedOn: iso });
    setFacts((f) => ({ ...f, [key]: key === 'installed' ? installedText(iso) : manufacturedText(iso) }));
  };
  const openYear = (key: DateKey) => (blankFacts ? 0 : key === 'manufactured' && details ? Number(details.manufactured.slice(-4)) : item.installed);
  const savePhoto = (photo: string | null) => saveItemExtras(fresh, item.id, { photo: photo ?? undefined });
  const datePicker = (key: DateKey, label: string, open: boolean) => (
    <div className="hc-c23-edit" key={key}>
      <DatePicker
        label={label}
        value={dates[key]}
        onValueChange={(iso) => pickDate(key, iso)}
        placeholder={facts[key]}
        openTo={openYear(key) ? new Date(openYear(key), 0, 1) : undefined}
        years={[1970, 2026]}
        defaultOpen={open}
        onClose={open ? () => setEditing(null) : undefined}
      />
    </div>
  );
  // Expected Life with its source: "15–20 years (Care Library)"
  const shown = (key: keyof typeof facts) =>
    key === 'life' && !/^Not (known|added)$/.test(facts.life) ? `${facts.life} (${lifeSource})` : facts[key];
  // Review change: in Edit the title (the appliance type) is a dropdown; a new type renames the item everywhere
  const [typeName, setTypeName] = useState(item.name);
  const typeOptions = [...new Set([...ITEM_TYPES, homeItems.find((i) => i.id === item.id)?.name ?? '', typeName])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  const pickType = (v: string) => {
    if (!v || v === typeName) return;
    logActivity({ category: 'home', title: `Changed ${typeName} to ${v}`, detail: 'Appliance type' });
    setTypeName(v);
    saveItemExtras(fresh, item.id, { name: v });
  };
  const typeSelect = (onDone?: () => void) => (
    <div id="hc-item-dialog-title" className="hc-c23-type">
      <Select
        label="Appliance Type"
        hideLabel
        placeholder=""
        options={typeOptions.map((t) => ({ value: t, label: t }))}
        value={typeName}
        onValueChange={(v) => {
          pickType(v);
          onDone?.();
        }}
        onBlur={onDone}
        autoFocus={!!onDone}
      />
    </div>
  );

  // Review change: the tabs head the pop-up, the same on web and phone (Live data was web only)
  // Review change: Upcoming right after Overview (what's next), then History, Warranty, Documents and Live Data
  const tabs: Tab[] = ['Overview', 'Upcoming', 'History', 'Warranty', 'Documents', 'Live Data'];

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
  // Review change: through the shared DataTable: search, sort by any column, filter (Done by, Account and the status
  // column) and drag columns into another order; on the phone the same rows as a list, with search, filter and Sort by
  const textOf = (n: ReactNode) => (typeof n === 'string' || typeof n === 'number' ? n : undefined);
  const pillLabel = (n: ReactNode) => (isValidElement<{ label?: string }>(n) ? n.props.label : undefined);
  const FILTER_COLS = ['Done by', 'Account'];
  const itemTable = (cols: string[], rows: ItemRow[]) => (
    <DataTable<ItemRow>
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
  const sampleWarranty: Warranty | null = warranty ? fromSampleWarranty(warranty, (details?.documents ?? []).filter((d) => d.tag === 'Warranty').map((d) => d.title)) : null;
  const allWarranties = [...warranties, ...(sampleWarranty ? [sampleWarranty] : [])];
  const warrantyTable = allWarranties.length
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
      )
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
  const docViewOf = (d: (typeof docs)[number]): DocView => ({ id: 'id' in d && typeof d.id === 'string' ? d.id : `${item.id}-${d.title}`, title: d.title, tag: d.tag, tone: d.tone, for: typeName, meta: d.meta });
  const docViews = docs.map(docViewOf);
  // Review change: the pop-up's Previous and Next go through this appliance's documents in the order the table shows them
  const [docOrder, setDocOrder] = useState<string[]>([]);
  const docSiblings = docOrder.length ? docOrder.flatMap((id) => docViews.filter((v) => v.id === id)) : docViews;
  // Review change: multi-select with bulk Download and Share, as on Documents
  const docBulk = useDocBulk();
  // Review change: the shared documents table (Document, Type, For, Details), as on Documents and a room's Documents
  // (was the pop-up's own table: Document, Type); a row opens the document pop-up over this one
  const docsTable = docs.length ? (
    <>
      {docBulk.note}
      <DocumentsTable
        id="item-documents"
        mobile={device === 'mobile'}
        rows={docViews.map((v) => ({ id: v.id, title: v.title, tag: v.tag, tone: v.tone, for: v.for, details: v.meta, meta: v.meta }))}
        onOpen={(r) => setDocView(docViews.find((v) => v.id === r.id) ?? null)}
        onShownChange={(rs) => setDocOrder(rs.map((r) => r.id))}
        bulkActions={(picked, clear) => docBulk.actions(picked.flatMap((r) => docViews.filter((v) => v.id === r.id)), clear)}
      />
    </>
  ) : (
    empty('No documents for this item yet.')
  );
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
  const warrantyPopup = viewing ? (
    <WarrantyDetailsDialog
      warranty={viewing}
      onEdit={() => {
        setWarrantyDialog(viewing);
        setViewing(null);
      }}
      onRemove={() => setConfirmRemove(viewing)}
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
    cells: [j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Needed by ${shortIso(j.needBy)}` : 'Open'],
    mobileSub: j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Needed by ${shortIso(j.needBy)}` : 'Open project',
    pill: <StatusPill label={OWNER_STAGE_LABEL[j.stage]} tone="info" />,
    onClick: () => setRecord({ kind: 'project', job: j, for: typeName }),
  }));
  const tasksBody = upcoming.length || projectRows.length
    ? itemTable(
        ['Upcoming', 'When', 'Type'],
        [...projectRows, ...upcoming.map((t) => ({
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
      )
    : empty('Nothing coming up. Scheduled upkeep and open projects for this appliance show up here.');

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
    Upcoming: tasksBody,
    'Live Data': devicesBody,
  };

  // Review change: Upcoming, History, Warranty and Documents show how many rows they hold; Live Data a dot, green
  // when a device is connected and reading (Live), red when not (none, paused or not connected)
  const tabCount: Partial<Record<Tab, number>> = {
    Upcoming: upcoming.length + projectRows.length,
    History: history.length,
    Warranty: allWarranties.length,
    Documents: docs.length,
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
    editing === key && (key === 'installed' || key === 'manufactured') ? (
      datePicker(key, label, true)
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
      <DetailRow key={key} label={label} value={shown(key)} onAction={() => setEditing(key)} actionIcon />
    );

  // Review change: where it was opened from: the breadcrumb, Previous and Next, and where the phone's back goes
  const from = params.get('from');
  const pageRoom = from === 'room' ? (loadRooms(fresh).find((r) => r.id === params.get('room')) ?? null) : null;
  const fromAll = from === 'all';
  const listPath = pageRoom ? roomPath(pageRoom.id, 'appliances') : fromAll ? `${propertiesPath()}?all=appliances` : homeTab('appliances');
  const stepIds = pageRoom ? itemsInRoomOf(pageRoom, fresh).map((i) => i.id) : listOrder(homeItemsFor(fresh));
  const steps = <ItemSteps current={item.id} ids={stepIds} onGo={(id) => navigate(itemPath(id, { room: pageRoom?.id, all: fromAll }), { replace: true })} />;
  const crumb = fromAll ? (
    <ConsoleBreadcrumb parent="Appliances" parentTo={listPath} current={typeName} />
  ) : (
    <ConsoleBreadcrumb
      parent="Properties"
      parentTo={propertiesPath()}
      trail={[
        { label: propertyAddress, to: homeTab('property') },
        ...(pageRoom ? [{ label: 'Rooms', to: homeTab('rooms') }, { label: pageRoom.name, to: listPath }] : [{ label: 'Appliances', to: listPath }]),
      ]}
      current={typeName}
    />
  );

  if (device === 'mobile') {
    // Review change: Overview is the details (tap a row to change it), then the photo
    const overview = (
      <Card className="hc-c23-overview" padding="large" gap={1}>
        {field('brand', 'Brand')}
        {field('model', 'Model')}
        {field('serial', 'Serial')}
        {field('manufactured', 'Manufactured Date')}
        {field('installed', 'Installation Date')}
        {field('life', 'Expected Life')}
        <DetailRow label="Warranty" value={warrantyLine} />
        {field('location', 'Location')}
        <PhotoDrop label="Photo of the unit" height={140} compact value={extras.photo} onChange={savePhoto} />
      </Card>
    );
    return (
      <MobileShell header={{ title: typeName, onBack: () => navigate(listPath) }} tab="house">
        {/* Review change: the app bar names it; Edit Type (a dropdown; a pick closes it) and Ask Agent under it */}
        <div className="hc-c23-head">
          {editing === 'type' ? (
            typeSelect(() => setEditing(null))
          ) : (
            <Button variant="tertiary" size="small" leadingIcon="edit" onClick={() => setEditing('type')} aria-label={`Change the appliance type (${typeName})`}>
              Edit Type
            </Button>
          )}
          <Button variant="secondary" size="small" leadingIcon="agent" onClick={askAgent} disabled={agentPaused} title={agentPaused ? AGENT_PAUSED : undefined}>
            Ask Agent
          </Button>
        </div>
        {tabRow}
        <div id="hc-c23-panel" className="hc-c23-tabpanel" role="tabpanel" aria-labelledby={tabId(tab)}>
          {tab === 'Overview' ? overview : <Card className="hc-c23-panel" padding="large" gap={1}>{panel[tab]}</Card>}
        </div>
        {steps}
        {docDialog}
        {warrantyPopup}
        {confirmPopup}
        {recordPopup}
        {docView && <DocumentDialog doc={docView} siblings={docSiblings} onGo={setDocView} onClose={() => setDocView(null)} />}
        {docBulk.dialog}
      </MobileShell>
    );
  }

  const webField = (key: keyof typeof facts, label: string) =>
    webEdit && key === 'location' ? (
      <div className="hc-c23-edit" key={key}>
        {locationSelect(label)}
      </div>
    ) : webEdit && (key === 'installed' || key === 'manufactured') ? (
      datePicker(key, label, false)
    ) : webEdit ? (
      <div className="hc-c23-edit" key={key}>
        <Input label={label} value={facts[key]} onValueChange={(v) => setFacts((f) => ({ ...f, [key]: v }))} />
      </div>
    ) : (
      <DetailRow key={key} label={label} value={shown(key)} />
    );

  // Review change: Edit is a pencil (a tick while editing, which ends it) at the top right of the Overview card (was by
  // the name, where it read as renaming); while editing, the appliance type is a dropdown at the top of the card
  const toggleEdit = () => setWebEdit((e) => !e);

  // Review change: Overview: the details on the left (two to a row), the photo on the right
  const overview = (
    <Card className="hc-c23-overview" padding="large" gap={3}>
      <button
        type="button"
        className="hc-c23-icon-btn hc-c23-card-edit hc-focus-ring"
        onClick={toggleEdit}
        aria-label={webEdit ? 'Done editing' : `Edit ${typeName} details`}
        title={webEdit ? 'Done' : 'Edit'}
        aria-pressed={webEdit}
      >
        <Icon name={webEdit ? 'check' : 'edit'} size={20} />
      </button>
      <div className="hc-c23-facts">
        {webEdit && (
          <div className="hc-c23-edit hc-c23-edit--type">
            <Select
              label="Appliance Type"
              placeholder=""
              options={typeOptions.map((t) => ({ value: t, label: t }))}
              value={typeName}
              onValueChange={pickType}
            />
          </div>
        )}
        {webField('brand', 'Brand')}
        {webField('model', 'Model')}
        {webField('serial', 'Serial')}
        {webField('manufactured', 'Manufactured Date')}
        {webField('installed', 'Installation Date')}
        {webField('life', 'Expected Life')}
        <DetailRow label="Warranty" value={warrantyLine} />
        {webField('location', 'Location')}
      </div>
      <PhotoDrop label="Photo of the unit" height={220} value={extras.photo} onChange={savePhoto} />
    </Card>
  );
  return (
    <WebShell nav={fromAll ? 'appliances' : 'house'}>
      <div className="hc-web">
        {crumb}
        <div className="hc-c23-head">
          <h1 className="hc-h2">{typeName}</h1>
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
        {steps}
      </div>
      {docDialog}
      {warrantyPopup}
      {confirmPopup}
      {recordPopup}
      {docView && <DocumentDialog doc={docView} siblings={docSiblings} onGo={setDocView} onClose={() => setDocView(null)} />}
        {docBulk.dialog}
    </WebShell>
  );
}
