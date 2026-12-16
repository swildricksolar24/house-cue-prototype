import { useState } from 'react';
import { loadRooms } from './_rooms';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { DataTable } from '../../../components/DataTable/DataTable';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TaskRow, type TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { Upload } from '../../../components/Upload/Upload';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { DOCUMENT_RECORDS, RecordLinks } from './_home-records';
import { homeItemsFor, listOrder, loadItemExtras } from './_items';
import { useItemPopup } from './_item-dialog';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { homeItems } from '../../data/sample';
import type { ScreenProps } from '../registry';
import { itemDetails } from './_item-details';
import { AddDocumentDialog } from './_c24-add-document';
import { asDocRow, linkedLabel, loadLinkedDocs } from './_linked-docs';
import { EmailImportDialog } from './_c24-email-import';
import { NeedsReviewBanner } from './_needs-review';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { useEmbedded } from '../../shells/Embedded';
import { DocumentDialog } from './_document-dialog';
import './C24-document-vault.css';

/** `item` and `details` are the web table's For and Details columns (review change: was one webMeta line) */
type Doc = { id: string; title: string; meta: string; item: string; details: string; tag: string; tone: TaskRowTagTone | 'neutral'; mobile: boolean; /** The appliance it's for, when it's one (Open Appliance) */ itemId?: string };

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
const itemTabDocs = (fresh: boolean): Doc[] => [
  // Review change: first the documents added with Add Document, kept with their links (_linked-docs.ts)
  ...loadLinkedDocs(fresh).map<Doc>((d) => ({
    id: d.id,
    title: d.title,
    meta: `${linkedLabel(d.links)} · ${d.added}`,
    item: linkedLabel(d.links),
    details: `${d.size} · ${d.added}`,
    tag: d.type,
    tone: asDocRow(d).tone,
    mobile: true,
    itemId: d.links.map((l) => (l.kind === 'item' ? l.id : l.itemId)).find((id) => !!id),
  })),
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
export const homeDocCount = (fresh: boolean) =>
  itemTabDocs(fresh).length + (fresh ? 0 : DOCS.length) + loadRooms(fresh).reduce((n, r) => n + (r.docs?.length ?? 0), 0);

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
  const itemPopup = useItemPopup(listOrder(homeList));
  const viewingItem = viewing && (viewing.itemId ?? homeList.find((i) => i.name.toLowerCase() === viewing.item.toLowerCase())?.id);
  const docDialog = viewing && (
    <DocumentDialog
      doc={{ id: viewing.id, title: viewing.title, tag: viewing.tag, tone: viewing.tone, for: viewing.item, meta: viewing.details }}
      onClose={() => setViewing(null)}
      onOpenAppliance={
        viewingItem
          ? () => {
              // Review change: the appliance pop-up has Back to this document
              const doc = viewing;
              setViewing(null);
              itemPopup.open(viewingItem, 'documents', { label: doc.title, onClick: () => setViewing(doc) });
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
  const shown = (docs: Doc[]) => docs.filter((d) => matches(filter, d));

  // Review change: on web the documents are a table (Document, Type, For, Details) instead of a list of rows; same
  // filters, search and order. Mobile keeps the list (the DataTable's list layout, with search, filter and Sort by).
  const table = (docs: Doc[], mobile = false) => {
    const list = shown(docs);
    if (!list.length)
      return (
        <Card padding="large" gap={3}>
          <StateBlock title="No matching documents" body="Try another search or document type." />
        </Card>
      );
    return (
      <DataTable<Doc>
        key={tableKey}
        id="docs-vault"
        label="documents"
        layout={mobile ? 'list' : 'table'}
        rows={list}
        rowKey={(d) => d.id}
        onRowClick={setViewing}
        rowClassName={() => 'hc-c24-table__row'}
        searchText={(d) => d.meta}
        wrapClassName="hc-c24-table-wrap"
        tableClassName="hc-c24-table"
        columns={[
          {
            key: 'document',
            label: 'Document',
            rowHeader: true,
            value: (d) => d.title,
            render: (d) => (
              <span className="hc-c24-table__doc">
                <span className="hc-c24-table__icon" aria-hidden>
                  <Icon name="document" size={20} />
                </span>
                {d.title}
              </span>
            ),
          },
          { key: 'type', label: 'Type', className: 'hc-c24-table__type', filter: true, value: (d) => d.tag, render: (d) => <StatusPill label={d.tag} tone={d.tone} /> },
          { key: 'for', label: 'For', className: 'hc-c24-table__for', filter: true, value: (d) => d.item, render: (d) => d.item },
          { key: 'details', label: 'Details', value: (d) => d.details, render: (d) => <span className="hc-muted">{d.details}</span> },
        ]}
        renderList={(rows) => (
          <div>
            {rows.map((d) => (
              <TaskRow
                key={d.id}
                title={d.title}
                meta={d.meta}
                icon="document"
                tag={d.tag}
                // TaskRow has no neutral tag tone; a scoped rule in the screen CSS styles it (reported as a gap)
                tagTone={d.tone as TaskRowTagTone}
                onClick={() => setViewing(d)}
              />
            ))}
          </div>
        )}
      />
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
        <Button fullWidth onClick={addDocument}>
          Add a document
        </Button>
        {addDialog}
        {importDialog}
        {docDialog}
        {itemPopup.dialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home" className="hc-c24">
      <div className="hc-web">
        <div className="hc-c24-web__head">
          {/* Review change: on the Home page's Documents tab (C95), a section title (h2) */}
          {embedded ? <h2 className="hc-h3">Documents</h2> : <h1 className="hc-h2">Documents</h1>}
          <Button variant="secondary" onClick={() => setImporting(true)}>
            Import from email
          </Button>
          <Button onClick={addDocument}>Upload</Button>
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
      {itemPopup.dialog}
    </WebShell>
  );
}
