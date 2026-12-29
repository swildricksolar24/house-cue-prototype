import { useState, type ReactNode } from 'react';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { answerReview, useHomeDocs, useReviewQueue } from './_documents';
import { homeItemsFor } from './_items';
import { RecordsCrumb } from './_home-records';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Select } from '../../../components/Select/Select';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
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
 * opens a picker of the home's appliances, Not mine sets it aside (nothing is deleted). Review change: the answers are kept
 * (_documents.ts): these are the documents that need you on Documents, where they can be answered too.
 * An answered card leaves the queue; when none are left the Empty state ("All sorted") shows, with Back to Documents.
 * Mobile shows two cards and sums up the rest; web shows them all (review change: as a table, one row per document).
 * Opened from C45's summary (?from=email, back → C45), else back to the property's Documents.
 */

type Doc = { id: string; title: string; meta: string; guess: string; guessLabel: string };

export default function IsThisYoursDocuments(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  const [params, setParams] = useSearchParams();
  const fromEmail = params.get('from') === 'email';

  const { fresh, queue: left, aside } = useReviewQueue();
  const queue: Doc[] = left.map((r) => ({ id: r.id, title: r.title, meta: `${r.found} · ${r.sure}`, guess: r.guess, guessLabel: r.guessLabel }));
  const notMine = aside.length;
  const homeItems = homeItemsFor(fresh);
  const itemName = (id: string) => homeItems.find((i) => i.id === id)?.name ?? left.find((r) => r.guess === id)?.guessLabel ?? id;
  const filed = useHomeDocs().docs.filter((d) => !d.review).length;
  /** The card whose "Other item" picker is open, and the item picked */
  const [picking, setPicking] = useState<string | null>(null);
  const [picked, setPicked] = useState('');
  /** What the last answer did, read out under the intro */
  const [done, setDone] = useState<string | null>(null);

  const answer = (doc: Doc, result: 'yes' | 'other' | 'not-mine') => {
    answerReview(fresh, doc.id, result === 'not-mine' ? { aside: true } : { item: result === 'yes' ? doc.guess : picked });
    setPicking(null);
    setPicked('');
    if (result === 'not-mine') {
      setDone(`${doc.title} is set aside. Nothing is deleted, and you can put it back from Documents.`);
    } else {
      setDone(`${doc.title} filed with ${result === 'yes' ? itemName(doc.guess) : itemName(picked)}.`);
    }
  };

  // Review change: Documents lives on My Home (its Documents tab)
  const toDocuments = () => flow.go('C95', '?tab=documents');
  const toAside = () => flow.go('C95', '?tab=documents&show=aside');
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

  const unsortedLink = notMine > 0 && (
    <Button variant="link" className="hc-c93-unsorted" onClick={toAside}>
      Not yours ({notMine}) ›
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
  const intro = `${n} document${n === 1 ? ' needs' : 's need'} a quick look. Your agent filed ${filed} others on its own.`;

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
      <MobileShell header={{ title: 'Is this yours?', onBack: back }} tab={fromEmail ? 'home' : 'house'}>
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
            <p className="hc-small hc-muted">“Not mine” sets it aside. Nothing is deleted.</p>
            {unsortedLink}
          </>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={fromEmail ? 'home' : 'house'}>
      <div className="hc-web">
        {/* Breadcrumb of the real path: the property / Documents / …, or Dashboard / Found in your email / … from C45 */}
        {fromEmail ? <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C08')} trail={[{ label: 'Found in your email', to: screenPath('C45') }]} current="Is this yours?" /> : <RecordsCrumb place="documents" current="Is this yours?" />}
        {state ?? (
          <>
            <header className="hc-c93-web__head">
              <h1 className="hc-h2">Is this yours?</h1>
              <p className="hc-medium hc-muted">{intro} “Not mine” sets it aside; nothing is deleted.</p>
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
