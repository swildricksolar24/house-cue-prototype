import { useState, type DragEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Banner } from '../../../components/Banner/Banner';
import { TableActionsRow, TableAddButton } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { SummaryTiles, type SummaryTile } from '../../../components/SummaryTiles/SummaryTiles';
import { plural } from '../../format';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useEmbedded } from '../../shells/Embedded';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { AddDocumentDialog, type DocStart } from './_c24-add-document';
import { EmailImportDialog } from './_c24-email-import';
import { addHomeDoc, answerReview, DEMO_FILE, docDay, factsFrom, improvementsOf, itemIn, permitsOf, useHomeDocs, type HomeDocs, type Missing } from './_documents';
import { DocumentsList } from './_documents-table';
import { NeedsCard } from './_glance';
import { RecordLinks, type RecordLink } from './_home-records';
import { homeItemsFor } from './_items';
import { setItemQuiet } from './_quiet';
import { loadRooms } from './_rooms';
import { money } from './_tasks';
import './_budget.css';
import './C24-document-vault.css';

/**
 * C24 Document vault — Figma mobile 215:12885 (batch 211:6296), web 215:15893 (batch 211:6297).
 * States: Empty 110:5156, Loading 110:5253, Error 110:5360 (+ web 110:5457/5592/5737). J1 Onboarding step 15.
 * Review change (Documents is one list; was type chips, a review banner, a table and a side panel): every document of the
 * home in one list, newest first, wherever it was added (_documents.ts). The boxes at the top, like Budget's: what needs
 * you, what's ending soon, what's missing, and all of them; picking one shows only what's in it. A row opens a quick look
 * (_document-flyout.tsx). Drop a file anywhere on the page to add it. The Health Report, Permits and Improvements, which
 * are read from the same documents, open from under the list. The page shows inside a property (C95 ?tab=documents) and
 * for every property (?all=documents); from a property, everything it opens stays in that property.
 */
export default function DocumentVault(_: ScreenProps) {
  const { device, screenState: rawState } = usePrototype();
  const embedded = useEmbedded();
  const home = useHomeDocs();
  const newState = useNewUserState(rawState, ['homeowner']);
  const screenState = home.fresh && home.docs.length && rawState === 'default' ? 'default' : newState;
  const mobile = device === 'mobile';
  const body = <Documents home={home} state={screenState} mobile={mobile} />;

  if (mobile)
    return (
      <MobileShell header={{ title: 'Documents' }} tab="home" className="hc-c24">
        {body}
      </MobileShell>
    );
  return (
    <WebShell nav="home" className="hc-c24">
      <div className="hc-web">
        {/* Embedded (a property's Documents, the menu's): the highlighted menu item names it; kept for screen readers */}
        {embedded ? <h2 className="hc-visually-hidden">Documents</h2> : <h1 className="hc-h2">Documents</h1>}
        {body}
      </div>
    </WebShell>
  );
}

function Documents({ home, state, mobile }: { home: HomeDocs; state: string; mobile: boolean }) {
  const { fresh, docs, needs, soon, missing, stillMissing, aside, quiet } = home;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Every property's Documents, from the main menu: what it opens stays under the main menu too
  const all = params.get('all') === 'documents';
  /* What's picked and what's open are kept in the address, so Back from a page returns to the same place */
  const setParam = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) if (v) next.set(k, v);
        else next.delete(k);
        return next;
      },
      { replace: true },
    );
  const show = params.get('show');
  const [adding, setAdding] = useState<{ file?: File; start?: DocStart; fills?: string; n: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [said, setSaid] = useState('');
  const [added, setAdded] = useState<string>();
  const [over, setOver] = useState(false);
  const [showAside, setShowAside] = useState(show === 'aside');
  const add = (x: Omit<NonNullable<typeof adding>, 'n'> = {}) => setAdding((was) => ({ ...x, n: (was?.n ?? 0) + 1 }));
  useDemoActions(adding ? [{ label: 'Homeowner Demo', onClick: () => add({ file: new File(['sample'], DEMO_FILE, { type: 'application/pdf' }) }) }] : []);

  /* ---------- the boxes ---------- */
  const picked = show === 'needs' ? needs : show === 'soon' ? soon : null;
  const first = (list: { title: string }[]) => (list.length > 1 ? `${list[0].title} + ${list.length - 1} more` : list[0]?.title);
  const month = docs.filter((d) => d.added).length;
  const tiles: SummaryTile[] = [
    { key: 'needs', label: 'Needs You', value: needs.length, meta: needs.length ? first(needs) : 'Nothing right now', empty: !needs.length, action: true },
    { key: 'soon', label: 'Ending Soon', value: soon.length, meta: soon.length ? `${soon[0].title}, ${docDay(soon[0].facts.ends!)}` : 'Nothing in 90 days', empty: !soon.length },
    { key: 'missing', label: 'Missing', value: stillMissing.length, meta: stillMissing.length ? first(stillMissing) : 'Your agent has what it needs', empty: !missing.length },
    { key: 'all', label: 'All Documents', value: docs.length, meta: month ? `${month} added today` : docs.length ? 'Newest first' : 'None yet', empty: !docs.length },
  ];
  const showing = show === 'missing' ? 'missing' : picked ? show : 'all';

  /* ---------- adding ---------- */
  const addButton = (
    <>
      {/* On the phone it's in Add Document, so the search keeps its room */}
      {!mobile && (
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setImporting(true)}>
          Import from Email
        </Button>
      )}
      <TableAddButton label="Add Document" onClick={() => add()} compact={mobile} />
    </>
  );
  const dialogs = (
    <>
      {adding && (
        <AddDocumentDialog
          key={adding.n}
          initialFile={adding.file}
          start={adding.start}
          onEmail={mobile && !adding.start ? () => (setAdding(null), setImporting(true)) : undefined}
          onCancel={() => setAdding(null)}
          onAdd={(id, title) => {
            setAdding(null);
            // Its quick look, with what follows (a reminder before it ends)
            setAdded(`${title} is in your documents.`);
            setParam({ open: id, show: null });
          }}
        />
      )}
      {importing && (
        <EmailImportDialog
          onClose={() => setImporting(false)}
          onAdd={(found) => {
            const items = homeItemsFor(fresh);
            for (const f of found) {
              const item = itemIn(`${f.linked} ${f.title}`, items);
              const room = item ? undefined : loadRooms(fresh).find((r) => f.linked.toLowerCase().includes(r.name.toLowerCase()));
              const { pages: _p, ...facts } = factsFrom(f.detail);
              addHomeDoc(fresh, { title: f.title, type: f.type, size: '', links: item ? [{ kind: 'item', id: item.id, label: item.name }] : room ? [{ kind: 'room', id: room.id, label: room.name }] : [], facts: { ...facts, found: 'From your email' } });
            }
            setImporting(false);
            setParam({ show: null });
            setSaid(`Added ${plural(found.length, 'document')} from your email.`);
          }}
        />
      )}
    </>
  );
  // Drop a file anywhere on the page
  const isFile = (e: DragEvent) => [...e.dataTransfer.types].includes('Files');
  const drop = {
    onDragEnter: (e: DragEvent) => isFile(e) && (e.preventDefault(), setOver(true)),
    onDragOver: (e: DragEvent) => isFile(e) && e.preventDefault(),
    onDragLeave: (e: DragEvent) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false),
    onDrop: (e: DragEvent) => {
      if (!isFile(e)) return;
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer.files[0];
      if (file && !adding) add({ file });
    },
  };
  const wrap = (inside: React.ReactNode) => (
    <div className="hc-docs" {...drop}>
      {inside}
      {over && !adding && (
        <div className="hc-docs__drop" aria-hidden>
          <Icon name="document" size={36} />
          <span className="hc-large-bold">Drop it to add it</span>
          <span className="hc-medium">Your agent reads it and fills in the rest</span>
        </div>
      )}
      {said && (
        <div className="hc-budget__said">
          <Banner tone="success" title={said} onClose={() => setSaid('')}>
            {null}
          </Banner>
        </div>
      )}
      {dialogs}
    </div>
  );

  if (state === 'loading')
    return wrap(
      <>
        <SkeletonCard label="Loading documents" />
        <SkeletonCard label="Loading documents" />
        <SkeletonCard label="Loading documents" />
      </>,
    );
  if (state === 'error') return wrap(<StateBlock kind="error" title="Couldn’t load your documents" body="Check your connection and try again. Nothing was lost." actionLabel="Try Again" onAction={() => setParam({ state: null })} />);

  const missingCard = (title: string) => (
    <NeedsCard
      title={title}
      calm="Nothing else is missing."
      items={missing.map((m: Missing) => ({
        key: m.id,
        tone: 'info' as const,
        icon: 'document' as const,
        title: m.title,
        detail: m.why,
        actions: (
          <Button variant="secondary" size="small" leadingIcon="plus" aria-haspopup="dialog" onClick={() => add({ start: { ...m.start, facts: { ...m.start.facts, fills: m.id } } })}>
            Add It
          </Button>
        ),
        quiet: { id: m.id, text: m.title, leave: 'Your agent stops looking for it.', now: quiet[m.id], set: (q) => setItemQuiet(m.id, q) },
      }))}
    />
  );

  if (state === 'empty')
    return wrap(
      <>
        <StateBlock title="No documents yet" body="Add receipts, manuals and warranties: drop a file here, take a photo, or bring them in from your email. Papers from your projects land here on their own." actionLabel="Add Document" onAction={() => add()} />
        <div className="hc-budget__start">
          <Button variant="secondary" onClick={() => setImporting(true)}>
            Import from Email
          </Button>
        </div>
        {missing.length > 0 && missingCard('Good Ones to Start With')}
      </>,
    );

  const improved = improvementsOf(docs, fresh).reduce((n, i) => n + i.amount, 0);
  const permits = permitsOf(docs).length;
  const records: RecordLink[] = [
    ...(fresh ? [] : [{ code: 'C72', title: 'Health Report', note: 'A summary of the home’s care to share with buyers or insurers', icon: 'shield' as const }]),
    { code: 'C77', title: 'Permits', note: permits ? `${permits} on file` : 'None on file yet', icon: 'document' },
    { code: 'C66', title: 'Improvements', note: improved ? `${money(improved)} so far, for tax time when you sell` : 'What you pay to improve the home, for tax time when you sell', icon: 'orders' },
  ];

  return wrap(
    <>
      <SummaryTiles label="Documents summary" tiles={tiles} selected={showing === 'all' ? null : showing} onSelect={(key) => setParam({ show: key === 'all' ? null : key })} />
      {show === 'missing' ? (
        <>
          <TableActionsRow>{addButton}</TableActionsRow>
          {missingCard('Your Agent Can’t Find These')}
        </>
      ) : (
        <DocumentsList
          id="docs-vault"
          home={home}
          rows={picked ?? docs}
          actions={addButton}
          open={params.get('open')}
          onOpen={(id) => (setAdded(undefined), setParam({ open: id }))}
          said={added}
          all={all}
        />
      )}
      {aside.length > 0 && (
        <div>
          <p className="hc-small hc-muted hc-docs__aside">
            You said {plural(aside.length, 'document')} {aside.length === 1 ? 'isn’t' : 'aren’t'} yours.{' '}
            <Button variant="link" size="small" aria-expanded={showAside} onClick={() => setShowAside(!showAside)}>
              {showAside ? 'Hide' : 'Show'}
            </Button>
          </p>
          {showAside && (
            <ul className="hc-budget__out">
              {aside.map((r) => (
                <li key={r.id}>
                  <span>
                    <span className="hc-medium-semibold">{r.title}</span> <span className="hc-small hc-muted">{r.found}</span>
                  </span>
                  <Button variant="secondary" size="small" onClick={() => (answerReview(fresh, r.id, null), setSaid(`${r.title} is back, under Needs You.`))}>
                    Put It Back
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <section className="hc-docs__more" aria-labelledby="hc-docs-more">
        <h3 id="hc-docs-more" className="hc-large-bold">
          Made from Your Documents
        </h3>
        <RecordLinks links={records} onOpen={(path) => navigate(path)} all={all} />
      </section>
    </>,
  );
}
