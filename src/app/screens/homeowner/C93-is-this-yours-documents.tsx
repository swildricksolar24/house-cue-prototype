import { useState, type ReactNode } from 'react';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { homeTab, propertiesPath } from './_home-links';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Select } from '../../../components/Select/Select';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { homeItems } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C93-is-this-yours-documents.css';

/**
 * C93 "Is this yours?" documents — Figma page "Cross-role · Agent decisions (B17)": mobile 469:1293, web 469:1444;
 * Empty 469:1391 / 505:8246, Loading 505:7871 / 505:8487, Error 505:8052 / 505:8736. J1 Onboarding, last step.
 *
 * A review queue of imported documents the agent is not sure about. Yes files it with the suggested item, Other item
 * opens a picker of the home's items (data/sample.ts homeItems), Not mine moves it to Unsorted (nothing is deleted).
 * An answered card leaves the queue; when none are left the Empty state ("All sorted") shows, with Back to Documents.
 * Mobile shows two cards and sums up the rest; web shows them all (review change: as a table, one row per document).
 * Opened from C24 Document vault (default, back → C24) or C45's summary (?from=email, back → C45).
 */

type Doc = { id: string; title: string; meta: string; guess: string; guessLabel: string };

/** Invented sample documents from the Figma frames */
const DOCS: Doc[] = [
  { id: 'invoice', title: 'Invoice · Saguaro Plumbing · Oct 14', meta: 'From email · 64% sure', guess: 'water-heater', guessLabel: 'Water heater (garage)' },
  { id: 'manual', title: 'Manual · PDF upload · Nov 2', meta: 'From upload · 58% sure', guess: 'dishwasher', guessLabel: 'Dishwasher (kitchen)' },
  { id: 'receipt', title: 'Receipt · Home store · Sep 30', meta: 'From email · 41% sure', guess: 'ceiling-fans', guessLabel: 'Ceiling fan (bedroom 2)' },
];

/** Documents the agent filed on its own, and already in Unsorted (Figma copy) */
const FILED = 21;
const UNSORTED = 2;

const itemName = (id: string) => homeItems.find((i) => i.id === id)?.name ?? id;

export default function IsThisYoursDocuments(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  const [params, setParams] = useSearchParams();
  const fromEmail = params.get('from') === 'email';

  const [queue, setQueue] = useState(DOCS);
  const [notMine, setNotMine] = useState(0);
  /** The card whose "Other item" picker is open, and the item picked */
  const [picking, setPicking] = useState<string | null>(null);
  const [picked, setPicked] = useState('');
  /** What the last answer did, read out under the intro */
  const [done, setDone] = useState<string | null>(null);

  const answer = (doc: Doc, result: 'yes' | 'other' | 'not-mine') => {
    setQueue((q) => q.filter((d) => d.id !== doc.id));
    setPicking(null);
    setPicked('');
    if (result === 'not-mine') {
      setNotMine((n) => n + 1);
      setDone(`${doc.title} moved to Unsorted. Nothing is deleted.`);
    } else {
      setDone(`${doc.title} filed with ${result === 'yes' ? itemName(doc.guess) : itemName(picked)}.`);
    }
  };

  // Review change: Documents lives on My Home (its Documents tab)
  const propName = usePropertyAddress();
  const toDocuments = () => flow.go('C95', '?tab=documents');
  const toUnsorted = () => flow.go('C95', '?tab=documents&filter=unsorted');
  const back = fromEmail ? () => flow.go('C45') : toDocuments;
  const retry = () =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.delete('state');
        return n;
      },
      { replace: true },
    );

  const unsortedLink = (
    <Button variant="link" className="hc-c93-unsorted" onClick={toUnsorted}>
      Unsorted ({UNSORTED + notMine}) ›
    </Button>
  );

  const allSorted = screenState === 'empty' || (screenState === 'default' && queue.length === 0);
  const state =
    screenState === 'loading' ? (
      <>
        <SkeletonCard label="Loading documents" />
        <SkeletonCard label="Loading documents" />
        <SkeletonCard label="Loading documents" />
      </>
    ) : screenState === 'error' ? (
      <StateBlock kind="error" title="Couldn’t load documents" body="Nothing was lost. Try again in a moment." actionLabel="Try again" onAction={retry} />
    ) : allSorted ? (
      <>
        {done && <Banner tone="success">{done}</Banner>}
        <StateBlock
          title="All sorted"
          body="New documents we’re not sure about show up here. Everything else is filed for you."
          actionLabel="Back to Documents"
          onAction={toDocuments}
        />
        {screenState === 'default' && unsortedLink}
      </>
    ) : null;

  const n = queue.length;
  const intro = `${n} document${n === 1 ? ' needs' : 's need'} a quick look. We filed ${FILED} others on our own.`;

  const card = (doc: Doc) => (
    <article key={doc.id} className="hc-c93-doc" aria-label={doc.title}>
      <div className="hc-c93-doc__title">
        <Icon name="document" size={20} />
        <h2 className="hc-medium-semibold">{doc.title}</h2>
      </div>
      <p className="hc-small hc-muted">{doc.meta}</p>
      {picking === doc.id ? (
        <>
          <Select
            label="Which item is it for?" required
            placeholder="Choose an item"
            options={homeItems.filter((i) => i.id !== doc.guess).map((i) => ({ value: i.id, label: `${i.name} (${i.where.toLowerCase()})` }))}
            value={picked}
            onValueChange={setPicked}
          />
          <div className="hc-c93-doc__actions">
            <Button onClick={picked ? () => answer(doc, 'other') : undefined} disabled={!picked}>
              File it
            </Button>
            <Button variant="secondary" onClick={() => setPicking(null)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="hc-medium">Is this for: {doc.guessLabel}?</p>
          <div className="hc-c93-doc__actions">
            <Button onClick={() => answer(doc, 'yes')}>Yes</Button>
            <Button
              variant="secondary"
              onClick={() => {
                setPicking(doc.id);
                setPicked('');
              }}
            >
              Other item
            </Button>
            <Button variant="secondary" onClick={() => answer(doc, 'not-mine')}>
              Not mine
            </Button>
          </div>
        </>
      )}
    </article>
  );

  // Review change: on web the queue is a table (Document with where it was found, Suggested item, answer buttons) instead of cards. Other
  // item swaps the row's suggestion for the item picker, and its buttons for File it / Cancel.
  const answerButtons = (doc: Doc) => (
    <div className="hc-c93-table__actions">
      {picking === doc.id ? (
        <>
          <Button size="small" onClick={picked ? () => answer(doc, 'other') : undefined} disabled={!picked}>
            File it
          </Button>
          <Button size="small" variant="secondary" onClick={() => setPicking(null)}>
            Cancel
          </Button>
        </>
      ) : (
        <>
          <Button size="small" onClick={() => answer(doc, 'yes')} aria-label={`Yes, ${doc.title} is for ${doc.guessLabel}`}>
            Yes
          </Button>
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              setPicking(doc.id);
              setPicked('');
            }}
          >
            Other item
          </Button>
          <Button size="small" variant="secondary" onClick={() => answer(doc, 'not-mine')}>
            Not mine
          </Button>
        </>
      )}
    </div>
  );
  // Review change: the queue goes through the shared DataTable: search (title, where it was found), sort by Document or
  // Suggested item, filter by Suggested item, and drag the columns into another order; on the phone the same search,
  // filter and Sort by over the cards (two cards, then the rest summed up, as before).
  const columns: DataTableColumn<Doc>[] = [
    {
      key: 'document',
      label: 'Document',
      rowHeader: true,
      value: (doc) => doc.title,
      render: (doc) => (
        <span className="hc-c93-table__doc">
          <span className="hc-c93-table__icon" aria-hidden>
            <Icon name="document" size={20} />
          </span>
          <span className="hc-c93-table__name">
            {doc.title}
            <span className="hc-small hc-muted">{doc.meta}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'item',
      label: 'Suggested item',
      className: 'hc-c93-table__item',
      filter: true,
      value: (doc) => doc.guessLabel,
      render: (doc) =>
        picking === doc.id ? (
          <Select
            label={`Which item is ${doc.title} for?`}
            hideLabel
            placeholder="Choose an item"
            options={homeItems.filter((i) => i.id !== doc.guess).map((i) => ({ value: i.id, label: `${i.name} (${i.where.toLowerCase()})` }))}
            value={picked}
            onValueChange={setPicked}
          />
        ) : (
          doc.guessLabel
        ),
    },
    {
      key: 'answer',
      label: 'Is it yours?',
      className: 'hc-c93-table__answer',
      fixed: true,
      render: (doc) => answerButtons(doc),
    },
  ];
  const queueTable = (renderList?: (shown: Doc[]) => ReactNode) => (
    <DataTable<Doc>
      id="c93-documents"
      label="documents to check"
      layout={renderList ? 'list' : 'table'}
      renderList={renderList}
      rows={queue}
      rowKey={(doc) => doc.id}
      searchText={(doc) => doc.meta}
      wrapClassName="hc-c93-table-wrap"
      tableClassName="hc-c93-table"
      columns={columns}
    />
  );

  const status = done && <Banner tone="success">{done}</Banner>;

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Is this yours?', onBack: back }} tab="home">
        {state ?? (
          <>
            <p className="hc-medium hc-muted">{intro}</p>
            {status}
            {queueTable((found) => {
              const shown = found.slice(0, 2);
              const rest = found.slice(2);
              return (
                <>
                  {shown.map(card)}
                  {rest.length > 0 && (
                    <ListRow
                      title={`${rest.length} more document${rest.length === 1 ? '' : 's'}`}
                      description={rest.map((d) => d.title).join(', ')}
                    />
                  )}
                </>
              );
            })}
            <p className="hc-small hc-muted">“Not mine” moves it to Unsorted. Nothing is deleted.</p>
            {unsortedLink}
          </>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        {/* Breadcrumb of the real path: Home / Documents / …, or Home / Found in your email / … from C45 */}
        <ConsoleBreadcrumb
          parent={fromEmail ? 'Dashboard' : 'Properties'}
          parentTo={fromEmail ? screenPath('C08') : propertiesPath()}
          trail={fromEmail ? [{ label: 'Found in your email', to: screenPath('C45') }] : [{ label: propName, to: homeTab('property') }, { label: 'Documents', to: homeTab('documents') }]}
          current="Is this yours?"
        />
        {state ?? (
          <>
            <header className="hc-c93-web__head">
              <h1 className="hc-h2">Is this yours?</h1>
              <p className="hc-medium hc-muted">{intro} “Not mine” moves it to Unsorted; nothing is deleted.</p>
            </header>
            {status}
            {queueTable()}
            {unsortedLink}
          </>
        )}
      </div>
    </WebShell>
  );
}
