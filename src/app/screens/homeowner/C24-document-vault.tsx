import { useState } from 'react';
import { loadRooms } from './_rooms';
import { Button } from '../../../components/Button/Button';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { Upload } from '../../../components/Upload/Upload';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { DOCUMENT_RECORDS, RecordLinks } from './_home-records';
import { homeItemsFor, loadItemExtras } from './_items';
import { useItemPopup } from './_item-dialog';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { homeItems } from '../../data/sample';
import type { ScreenProps } from '../registry';
import { itemDetails } from './_item-details';
import { AddDocumentDialog } from './_c24-add-document';
import { asDocRow, linkedLabel, loadLinkedDocs, type LinkedDoc } from './_linked-docs';
import { EmailImportDialog } from './_c24-email-import';
import { NeedsReviewBanner } from './_needs-review';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { useEmbedded } from '../../shells/Embedded';
import { DocumentDialog, useDocBulk, type DocView } from './_document-dialog';
import { applyDocEdits, useDocEditsChanged } from './_doc-edits';
import { DocumentsTable, type DocTableRow } from './_documents-table';
import { TableActionsRow, TableAddButton } from '../../../components/DataTable/DataTable';
import './C24-document-vault.css';

/** `item` and `details` are the web table's For and Details columns (review change: was one webMeta line) */
type Doc = { id: string; title: string; meta: string; item: string; details: string; tag: string; tone: TaskRowTagTone | 'neutral'; mobile: boolean; /** The appliance it's for, when it's one (Open Appliance) */ itemId?: string; /** Review change: what changes and deletions know it by (_doc-edits.ts) */ editKey?: string };

/** Invented sample docs from the Figma frames */
const DOCS: Doc[] = [
  { id: 'manual', title: 'Trane XR14 owner’s manual', meta: 'AC / Heat Pump · from email', item: 'AC / Heat Pump', details: 'from email · Mar 2023', tag: 'Manual', tone: 'info', mobile: true },
  { id: 'wh-receipt', title: 'Water heater receipt', meta: '$1,240 · Jun 4, 2020', item: 'Water Heater', details: '$1,240 · Jun 4, 2020', tag: 'Receipt', tone: 'success', mobile: true },
  { id: 'wh-warranty', title: 'Rheem water heater warranty', meta: '', item: 'Water Heater', details: 'ends Jun 2026', tag: 'Warranty', tone: 'success', mobile: false },
  { id: 'permit', title: 'Pool barrier permit', meta: 'City of Phoenix · 2019', item: 'Whole home', details: 'City of Phoenix · 2019', tag: 'Permit', tone: 'neutral', mobile: true },
  { id: 'ac-invoice', title: 'AC tune-up invoice', meta: '', item: 'AC / Heat Pump', details: 'Zephyrline HVAC · $149 · Mar 12, 2025', tag: 'Invoice', tone: 'info', mobile: false },
  { id: 'inspection', title: 'Home inspection report', meta: 'Mar 2023 · 42 pages', item: 'Whole home', details: 'Mar 2023 · 42 pages', tag: 'Inspection', tone: 'warning', mobile: true },
];

/** Review change: then every other document of the items on Systems and appliances (_item-details.ts, also on each item's page) */
DOCS.push(
  ...homeItems
    .flatMap((i) =>
      (itemDetails[i.id]?.documents ?? []).map<Doc>((d, n) => ({
        id: `${i.id}-doc-${n}`,
        itemId: i.id,
        title: d.title,
        meta: d.meta,
        item: i.name,
        details: d.meta.replace(/^From/, 'from'),
        tag: d.tag,
        tone: d.tone,
        mobile: true,
      })),
    )
    .filter((d) => !DOCS.some((x) => x.title === d.title)),
);

/**
 * Review change: the documents added on an item's Documents tab (C23, kept in _items.ts item extras), newest first, for
 * the item they belong to ("Water heater · 234 KB · added today")
 */
/** A document added with Add Document (or a relinked sample) as a row */
const fromLinked = (d: LinkedDoc): Doc => ({
  id: d.id,
  title: d.title,
  meta: `${linkedLabel(d.links)} · ${d.added}`,
  item: linkedLabel(d.links),
  details: `${d.size} · ${d.added}`,
  tag: d.type,
  tone: asDocRow(d).tone,
  mobile: true,
  itemId: d.links.map((l) => (l.kind === 'item' ? l.id : l.itemId)).find((id) => !!id),
});

const itemTabDocs = (fresh: boolean): Doc[] => [
  // Review change: first the documents added with Add Document, kept with their links (_linked-docs.ts)
  ...loadLinkedDocs(fresh).map(fromLinked),
  ...homeItemsFor(fresh).flatMap((i) =>
    (loadItemExtras(fresh, i.id).docs ?? []).map<Doc>((d, n) => ({
      id: `${i.id}-added-${n}`,
      itemId: i.id,
      title: d.title,
      meta: `${i.name} · ${d.meta}`,
      item: i.name,
      details: d.meta,
      tag: d.tag,
      tone: d.tone,
      mobile: true,
    })),
  ),
];

const MOBILE_FILTERS = ['All', 'Receipts', 'Manuals', 'Warranties'];
const WEB_FILTERS = [...MOBILE_FILTERS, 'Permits', 'Invoices'];

/** "Receipts" → "Receipt" to match a document tag */
const matches = (filter: string, d: Doc) => filter === 'All' || d.tag === filter.replace(/s$/, '');

/** Review change: how many documents the property has (its page's summary line, C95): these, plus the ones added to rooms */
// Review change: less the deleted ones (_doc-edits.ts)
export const homeDocCount = (fresh: boolean) =>
  applyDocEdits([...itemTabDocs(fresh), ...(fresh ? [] : DOCS)]).length + loadRooms(fresh).reduce((n, r) => n + applyDocEdits(r.docs ?? []).length, 0);

/**
 * Review change: the documents as they are now: an added one's For and line from where it's kept (Linked To can change
 * in Edit), less the deleted ones, with the changed ones renamed or retyped
 */
const current = (fresh: boolean, list: Doc[]): (Doc & { editKey: string })[] => {
  const kept = loadLinkedDocs(fresh);
  // and any of yours not in the list yet (a sample document relinked in Edit becomes one), at the top
  const fresher = kept.filter((k) => !list.some((d) => d.id === k.id)).map(fromLinked);
  return applyDocEdits(
    [...fresher, ...list].map((d) => {
      const k = d.id.startsWith('doc-') ? kept.find((x) => x.id === d.id) : undefined;
      return k ? fromLinked(k) : d;
    }),
  ).map((d) => ({ ...d, tone: d.tone as Doc['tone'] }));
};

/**
 * C24 Document vault — Figma mobile 215:12885 (batch 211:6296), web 215:15893 (batch 211:6297).
 * States: Empty 110:5156, Loading 110:5253, Error 110:5360 (+ web 110:5457/5592/5737). J1 Onboarding step 15.
 * Review change: Upload, the side panel's drop zone (with the dropped file) and "Add a document" open the Add a document
 * dialog (_c24-add-document.tsx) instead of jumping to the next onboarding step (C46). The new document goes to the top
 * of the list.
 * Review change: "Import from email" opens the email import dialogs (_c24-email-import.tsx: provider, confirm account,
 * searching, found documents) instead of going to C44; the documents you keep go to the top of the list, "from email".
 */
export default function DocumentVault(_: ScreenProps) {
  const { device, screenState: rawState } = usePrototype();
  const embedded = useEmbedded();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const fresh = useNewUser() === 'homeowner';
  // Review change: plus the documents added on items' pages, at the top; a new homeowner sees only those (so the list,
  // not the empty state, once they've added one)
  const fromItems = itemTabDocs(fresh);
  const newState = useNewUserState(rawState, ['homeowner']);
  const screenState = fresh && fromItems.length && rawState === 'default' ? 'default' : newState;
  const [filter, setFilter] = useState('All');
  // Review change: a new document clears the table's search (it was the screen's own query), so it shows at the top
  const [tableKey, setTableKey] = useState(0);
  const [docs, setDocs] = useState<Doc[]>(() => [...fromItems, ...(fresh ? [] : DOCS)]);
  // Add a document dialog: false = closed, null = open with no file, File = opened from the drop zone with that file
  const [adding, setAdding] = useState<File | null | false>(false);
  // Review change: a document opens its pop-up (_document-dialog.tsx): preview, Read, Download, Share, Ask Agent
  const [viewing, setViewing] = useState<Doc | null>(null);
  // Review change: Open Appliance (an appliance's document) opens the appliance pop-up here, on its Documents tab
  const homeList = homeItemsFor(fresh);
  const itemPopup = useItemPopup();
  const viewingItem = viewing && (viewing.itemId ?? homeList.find((i) => i.name.toLowerCase() === viewing.item.toLowerCase())?.id);
  const toView = (d: Doc): DocView => ({ id: d.id, title: d.title, tag: d.tag, tone: d.tone, for: d.item, meta: d.details, editKey: d.editKey });
  // Review change: re-reads when a document is changed or deleted
  useDocEditsChanged();
  const now = current(fresh, docs);
  // The shared documents table's row for a document, and back
  const asTableRow = (d: Doc): DocTableRow => ({ id: d.id, title: d.title, tag: d.tag, tone: d.tone, for: d.item, details: d.details, meta: d.meta });
  const byId = (id: string): Doc | null => now.find((d) => d.id === id) ?? null;
  // Review change: the documents in the order the table shows them (searched, filtered, sorted), for the pop-up's
  // Previous and Next
  const [order, setOrder] = useState<Doc[]>([]);
  // Review change: bulk Download and Share for the documents picked in the table (web) or after Select (phone)
  const bulk = useDocBulk();
  const bulkShareDialog = bulk.dialog;
  const docDialog = viewing && (
    <DocumentDialog
      doc={toView(viewing)}
      siblings={order.map(toView)}
      onGo={(v) => setViewing(order.find((d) => d.id === v.id) ?? null)}
      onClose={() => setViewing(null)}
      onOpenAppliance={
        viewingItem
          ? () => {
              // Review change: the appliance's page, on its Documents tab (the browser's Back returns here)
              setViewing(null);
              itemPopup.open(viewingItem, 'documents');
            }
          : undefined
      }
    />
  );
  const addDocument = () => setAdding(null);
  const [importing, setImporting] = useState(false);
  const importDialog = importing && (
    <EmailImportDialog
      onClose={() => setImporting(false)}
      onAdd={(found) => {
        setDocs((list) => [
          ...found.map((f, i) => ({
            id: `email-${list.length + i + 1}`,
            title: f.title,
            meta: `${f.linked} · from email`,
            item: f.linked,
            details: `from email · ${f.detail}`,
            tag: f.type,
            tone: (f.type === 'Receipt' || f.type === 'Warranty' ? 'success' : 'info') as Doc['tone'],
            mobile: true,
          })),
          ...list,
        ]);
        setFilter('All');
        setTableKey((k) => k + 1);
        setImporting(false);
      }}
    />
  );
  const addDialog = adding !== false && (
    <AddDocumentDialog
      initialFile={adding}
      onCancel={() => setAdding(false)}
      onAdd={(d) => {
        const where = d.linked;
        setDocs((list) => [
          {
            id: d.saved.id,
            title: d.title,
            meta: `${where} · added today`,
            item: where,
            details: `${d.size} · added today`,
            tag: d.type,
            tone: ['Receipt', 'Warranty'].includes(d.type) ? 'success' : ['Manual', 'Invoice'].includes(d.type) ? 'info' : d.type === 'Inspection' ? 'warning' : 'neutral',
            mobile: true,
          },
          ...list,
        ]);
        setFilter('All');
        setTableKey((k) => k + 1);
        setAdding(false);
      }}
    />
  );

  const state =
    screenState === 'empty' ? (
      <StateBlock title="No documents yet" body="Add receipts, manuals and warranties, or import them from email." actionLabel="Add a document" onAction={addDocument} />
    ) : screenState === 'error' ? (
      <StateBlock kind="error" title="Couldn’t load your documents" body="Check your connection and try again. Nothing was lost." actionLabel="Try again" />
    ) : screenState === 'loading' ? (
      <>
        <SkeletonCard label="Loading documents" />
        <SkeletonCard label="Loading documents" />
        <SkeletonCard label="Loading documents" />
      </>
    ) : null;

  const chips = (filters: string[]) => (
    <ChipGroup scroll className="hc-c24-chips" role="radiogroup" aria-label="Document type">
      {filters.map((f) => (
        <Chip
          key={f}
          role="radio"
          aria-checked={filter === f}
          size="small" selected={filter === f}
          onClick={() => setFilter(f)}
        >
          {f}
        </Chip>
      ))}
    </ChipGroup>
  );

  // Review change: the screen's own search box is gone: the shared DataTable below has search (by title, type, for and
  // details), sort, a Filter menu (Type, For) and column reordering; the type chips stay as the quick filter
  const shown = (list: Doc[]) => current(fresh, list).filter((d) => matches(filter, d));

  // Review change: on web the documents are a table (Document, Type, For, Details) instead of a list of rows; same
  // filters, search and order. Mobile keeps the list (the DataTable's list layout, with search, filter and Sort by).
  // Review change: Import from Email and Upload (the phone: Add a Document, just the +) at the end of the search line
  const docActions = (mobile: boolean) =>
    mobile ? (
      <TableAddButton label="Add a Document" onClick={addDocument} compact />
    ) : (
      <>
        <Button variant="secondary" onClick={() => setImporting(true)}>
          Import from Email
        </Button>
        <TableAddButton label="Upload" onClick={addDocument} />
      </>
    );
  const table = (docs: Doc[], mobile = false) => {
    const list = shown(docs);
    if (!list.length)
      return (
        <>
          <TableActionsRow>{docActions(mobile)}</TableActionsRow>
          <Card padding="large" gap={3}>
            <StateBlock title="No matching documents" body="Try another search or document type." />
          </Card>
        </>
      );
    return (
      <>
      {/* What the last bulk Download or Share did */}
      {bulk.note}
      <DocumentsTable
        key={tableKey}
        id="docs-vault"
        mobile={mobile}
        rows={list.map(asTableRow)}
        onOpen={(r) => setViewing(byId(r.id))}
        onShownChange={(rs) => setOrder(rs.map((r) => byId(r.id)).filter((d): d is Doc => !!d))}
        bulkActions={(picked, clear) => bulk.actions(picked.flatMap((r) => { const d = byId(r.id); return d ? [toView(d)] : []; }), clear)}
        actions={docActions(mobile)}
      />
      </>
    );
  };

  // Review change: Permits and Improvements (were under Records, now split up: _home-records.tsx) open from a card here;
  // not for a new homeowner, who has neither yet
  const recordsCard = !fresh && (
    <Card padding="large" gap={2} aria-labelledby="hc-c24-records-title">
      <h2 id="hc-c24-records-title" className="hc-large-bold">
        Permits and Improvements
      </h2>
      <RecordLinks links={DOCUMENT_RECORDS} />
    </Card>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Documents' }} tab="home" className="hc-c24">
        {chips(MOBILE_FILTERS)}
        {!state && <NeedsReviewBanner />}
        {state ?? table(docs.filter((d) => d.mobile), true)}
        {recordsCard}
        {state && (
          <Button fullWidth onClick={addDocument}>
            Add a document
          </Button>
        )}
        {addDialog}
        {importDialog}
        {docDialog}
        {bulkShareDialog}
        {itemPopup.dialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home" className="hc-c24">
      <div className="hc-web">
        {/* Review change: embedded (a property's Documents, the menu's) no title on screen (the highlighted menu item names
            it; kept for screen readers); Import from Email and Upload at the end of the search line (here only while
            there's no list) */}
        <div className="hc-c24-web__head">
          {embedded ? <h2 className="hc-visually-hidden">Documents</h2> : <h1 className="hc-h2">Documents</h1>}
          {state && docActions(false)}
        </div>
        <div className="hc-c24-web__filters">
          {chips(WEB_FILTERS)}
        </div>
        {!state && <NeedsReviewBanner />}
        <div className="hc-web__cols">
          {state ? <Card className="hc-c24-card--list" padding="large" gap={3}>{state}</Card> : <div className="hc-c24-web__main">{table(docs)}</div>}
          <aside className="hc-c24-web__side">
            <Card padding="large" gap={3}>
              <h2 className="hc-large-bold">Add documents</h2>
              <Upload onFiles={(files) => files[0] && setAdding(files[0])} />
              <p className="hc-small hc-muted">
                Or take a photo in the app, or forward receipts to your HouseCue import address (set up in Settings).
              </p>
            </Card>
            {recordsCard}
          </aside>
        </div>
      </div>
      {addDialog}
      {importDialog}
      {docDialog}
      {bulkShareDialog}
      {itemPopup.dialog}
    </WebShell>
  );
}
