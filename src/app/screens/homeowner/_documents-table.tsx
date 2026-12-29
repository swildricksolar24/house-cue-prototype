import { useState, type ReactNode } from 'react';
import { DataTable, SelectableItem, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { onActivateKey } from '../../shells/DialogClose';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DocStatus, DocumentFlyout } from './_document-flyout';
import { useDocBulk } from './_document-dialog';
import { asksOf, docDay, endsText, findDoc, mainPlaces, type HomeDoc, type HomeDocs } from './_documents';
import { glanceNav } from './_glance';
import { recordTable, TwoLines } from './_record-table';
import { money } from './_tasks';
import './_documents-table.css';

/**
 * Review change: the documents list, the same everywhere (Documents, a room's and an appliance's Documents tab): the
 * document (who it's from and how much), its type, what it's for and its date, newest first, looking like Tasks, Quotes and
 * Projects. A row opens the document's flyout; picked rows can be downloaded, shared or deleted together. Not a screen.
 */
const DocIcon = () => (
  <span className="hc-c40-job-icon hc-doc-icon" aria-hidden>
    <Icon name="document" size={20} />
  </span>
);
const sub = (d: HomeDoc) => [d.tag === 'Permit' && d.facts.number, d.facts.from, d.facts.amount !== undefined && money(d.facts.amount)].filter(Boolean).join(' · ') || d.facts.found || d.facts.number || '';
const placeLine = (d: HomeDoc) => (d.review ? d.review.sure : [...mainPlaces(d).slice(1).map((p) => p.label), mainPlaces(d)[0]?.sub].filter(Boolean).slice(0, 2).join(' · '));

export function DocumentsList({
  id,
  home,
  rows,
  actions,
  open: openIn,
  onOpen: openOut,
  said,
  all,
  here,
}: {
  /** Unique per list (keeps its column order for the session) */
  id: string;
  home: HomeDocs;
  rows: HomeDoc[];
  /** Its Add button, at the end of the search line */
  actions?: ReactNode;
  /** The open document, when the page keeps it (in the address) */
  open?: string | null;
  onOpen?: (id: string | null) => void;
  /** Said in the flyout when it opens ("Added to Documents") */
  said?: string;
  all?: boolean;
  /** The page the list is on ("Appliance:<id>"): its documents don't offer to open it */
  here?: string;
}) {
  const mobile = usePrototype().device === 'mobile';
  const bulk = useDocBulk(home);
  const [mine, setMine] = useState<string | null>(null);
  const [shownIds, setShownIds] = useState<string[]>([]);
  const setOpen = openOut ?? setMine;
  const doc = findDoc(home.docs, openIn !== undefined ? openIn : mine);
  const asks = (d: HomeDoc) => asksOf(d, home.quiet).length > 0;

  const columns: DataTableColumn<HomeDoc>[] = [
    {
      key: 'document',
      label: 'Document',
      className: 'hc-doc-col',
      rowHeader: true,
      value: (d) => d.title,
      render: (d) => (
        <div className="hc-c40-job-cell">
          <DocIcon />
          <div className="hc-c40-job">
            <span>{d.title}</span>
            <span className="hc-small hc-muted hc-c11-sub">{sub(d)}</span>
          </div>
        </div>
      ),
    },
    { key: 'type', label: 'Type', className: 'hc-doc-col--type', filter: true, value: (d) => d.tag, render: (d) => <StatusPill label={d.tag} tone="neutral" /> },
    { key: 'for', label: 'For', className: 'hc-doc-col--for', filter: true, value: (d) => d.for.split(', ')[0], render: (d) => <div className="hc-doc-for"><TwoLines first={d.for.split(', ')[0]} second={placeLine(d)} /></div> },
    {
      key: 'date',
      label: 'Date',
      className: 'hc-doc-col--date',
      value: (d) => d.facts.date ?? '',
      orderLabels: ['Oldest first', 'Newest first'],
      sortFirst: -1,
      render: (d) => (
        <span className="hc-doc-when">
          <TwoLines first={d.facts.date ? docDay(d.facts.date) : d.added ? 'Added today' : '—'} second={endsText(d)} />
          <DocStatus doc={d} asks={asks(d)} />
        </span>
      ),
    },
  ];
  return (
    <>
      {bulk.note}
      <DataTable<HomeDoc>
        {...recordTable}
        id={id}
        label="documents"
        layout={mobile ? 'list' : 'table'}
        rows={rows}
        rowKey={(d) => d.id}
        rowLabel={(d) => d.title}
        onRowClick={(d) => setOpen(d.id)}
        onShownChange={(found) => setShownIds(found.map((d) => d.id))}
        bulkActions={bulk.actions}
        actions={actions}
        searchText={(d) => [d.meta, d.for, d.facts.number, ...d.places.map((p) => `${p.label} ${p.sub ?? ''}`)].join(' ')}
        columns={columns}
        renderList={(found, pick) => (
          <div className="hc-c40-tenant-list">
            {found.map((d) => {
              const open = () => setOpen(d.id);
              const row = (
                <div key={d.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={open} onKeyDown={onActivateKey(open)} role="button" tabIndex={0}>
                  <DocIcon />
                  <div className="hc-c40-tenant-row__text">
                    <p className="hc-medium-semibold">{d.title}</p>
                    <p className="hc-small hc-muted">{[d.tag, d.for.split(', ')[0], endsText(d) ?? (d.facts.date && docDay(d.facts.date))].filter(Boolean).join(' · ')}</p>
                  </div>
                  <DocStatus doc={d} asks={asks(d)} />
                </div>
              );
              return pick ? (
                <SelectableItem key={d.id} checked={pick.isPicked(d)} label={d.title} onToggle={() => pick.toggle(d)}>
                  {row}
                </SelectableItem>
              ) : (
                row
              );
            })}
          </div>
        )}
      />
      {doc && <DocumentFlyout doc={doc} home={home} nav={glanceNav('document', doc.id, shownIds.includes(doc.id) ? shownIds : [doc.id], setOpen)} all={all} here={here} said={said} onOpen={setOpen} onClose={() => setOpen(null)} />}
      {bulk.dialog}
    </>
  );
}
