import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { loadDocFile } from '../../prototype/docFiles';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { Flyout } from '../../shells/Flyout';
import { FormDialog } from '../../shells/EditDialog';
import { EditDocumentDialog } from './_c24-add-document';
import { DeleteDocsDialog, DocPage, fileFormat, FilePreview, loadShares, pageCount, printHtml, printUrl, Reader, ShareDialog, shareDocuments, type Kept } from './_document-dialog';
import { answerReview, asksOf, countsAskId, docDay, endsSoon, endsText, hasEnded, mainPlaces, PERMIT_STATUSES, placePath, remindBefore, reminderOf, removeDocs, setReminderAmount, reviewAskId, saveDocument, saveFacts, type HomeDoc, type HomeDocs, type Place } from './_documents';
import { Fact, GlanceCard, GlanceTitle, NeedsCard, type Attention, type GlanceNav } from './_glance';
import { homeItemsFor } from './_items';
import { setItemQuiet } from './_quiet';
import { linkName } from './_task-attachments';
import { dayLabel, money } from './_tasks';
import './_appliance-flyout.css';
import './_document-dialog.css';

/**
 * Review change (Documents is one list): a document's quick look, the same from Documents, an appliance's, a room's and a
 * project's Documents tab (was a pop-up). First what it needs from you, answered right here: is it yours, does it count as
 * an improvement, a reminder before it ends. Then the page with Read, Share, Download, Print, Edit and Delete, what it says,
 * and what it belongs to, each opening its own page. `all`: opened from Documents for every property (the main menu);
 * otherwise everything it opens stays in the property.
 */

/** Its status in a word; none when there's nothing to say */
export function DocStatus({ doc, asks }: { doc: HomeDoc; asks?: boolean }) {
  if (asks) return <StatusPill label="Needs You" tone="warning" />;
  if (hasEnded(doc)) return <StatusPill label="Ended" tone="neutral" />;
  if (doc.renewed) return <StatusPill label="Renewed" tone="neutral" />;
  if (endsSoon(doc)) return <StatusPill label="Ending Soon" tone="warning" />;
  if (doc.facts.status) return <StatusPill label={doc.facts.status} tone={doc.facts.status === 'Closed' ? 'success' : 'info'} />;
  return null;
}

const PLACE_ICON: Record<Place['kind'], IconName> = { Appliance: 'devices', Room: 'home', Project: 'tasks', Task: 'checkbox-checked' };

export function DocumentFlyout({ doc, home, nav, all, here, said, onOpen, onClose }: { doc: HomeDoc; home: HomeDocs; nav: GlanceNav; all?: boolean; /** The page it's opened on (a project's own), so it doesn't offer to open that */ here?: string; /** What just happened ("Added to Documents") */ said?: string; /** It goes by another id now (given other links) */ onOpen: (id: string) => void; onClose: () => void }) {
  const { fresh, tasks, quiet } = home;
  const navigate = useNavigate();
  const [layer, setLayer] = useState<'read' | 'share' | 'edit' | 'delete' | 'pick' | null>(null);
  const [note, setNote] = useState<{ on: string; text: string } | null>(said ? { on: doc.id, text: said } : null);
  const say = (text: string) => setNote({ on: doc.id, text });
  const url = doc.url;

  /* ---------- its file ---------- */
  const [file, setFile] = useState<Kept | null>(null);
  const [version, setVersion] = useState(0);
  const key = doc.editKey;
  useEffect(() => {
    let live = true;
    let at: string | undefined;
    setFile(null);
    void loadDocFile(key).then((f) => {
      at = f?.url;
      if (live) setFile(f);
    });
    return () => {
      live = false;
      if (at) URL.revokeObjectURL(at);
    };
  }, [key, version]);
  const read = () => (url ? void window.open(url, '_blank', 'noopener') : setLayer('read'));
  const download = () => {
    if (!file) return say('This is a sample document, so there’s no file to download. In the app this saves the PDF.');
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name;
    a.click();
    say(`Downloaded ${file.name}.`);
  };
  // Print: its drawn pages, or the image or PDF, in the browser's print dialog
  const [printing, setPrinting] = useState(false);
  const pages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!printing) return;
    printHtml(doc.title, pages.current?.innerHTML ?? '');
    setPrinting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printing]);
  const print = () => {
    if (!file) setPrinting(true);
    else if (file.type === 'application/pdf') printUrl(file.url);
    else if (file.type.startsWith('image/')) printHtml(doc.title, `<img src="${file.url}" alt="" style="max-width:100%">`);
    else say('This file type can’t be printed here. Download it, then print it from your computer.');
  };

  /* ---------- what it needs ---------- */
  const asks = asksOf(doc, quiet);
  const reminder = doc.facts.ends && !hasEnded(doc) && !doc.renewed ? reminderOf(doc, tasks) : undefined;
  const remindId = `doc-ends:${doc.editKey}:${doc.facts.ends}`;
  const quietOf = (id: string, text: string, leave: string) => ({ id, text, leave, now: quiet[id], set: (q: Parameters<typeof setItemQuiet>[1]) => setItemQuiet(id, q) });
  const { f, review } = { f: doc.facts, review: doc.review };
  const items = homeItemsFor(fresh);
  const guess = items.find((i) => i.id === review?.guess);
  const needs: Attention[] = [
    ...(review
      ? [
          {
            key: 'review',
            tone: 'warning' as const,
            icon: 'caution' as const,
            title: `Is this for your ${(guess?.name ?? review.guessLabel).toLowerCase()}?`,
            detail: `${review.found}. Your agent is ${review.sure}, so it’s asking.`,
            actions: (
              <>
                <Button size="small" onClick={() => (answerReview(fresh, review.id, { item: review.guess }), say(`Filed with ${guess?.name ?? review.guessLabel}.`))}>
                  Yes, It Is
                </Button>
                <Button variant="secondary" size="small" aria-haspopup="dialog" onClick={() => setLayer('pick')}>
                  Something Else
                </Button>
                <Button variant="secondary" size="small" onClick={() => (answerReview(fresh, review.id, { aside: true }), onClose())}>
                  Not Mine
                </Button>
              </>
            ),
            quiet: quietOf(reviewAskId(doc), doc.title, 'It stays in your documents, not linked to anything.'),
          },
        ]
      : []),
    ...(asks.includes('counts') || quiet[countsAskId(doc)]
      ? [
          {
            key: 'counts',
            tone: 'info' as const,
            icon: 'dollar-sign' as const,
            title: 'Did this improve the home, or fix it?',
            detail: 'An improvement adds to what the home cost you, which can lower the tax when you sell. A repair doesn’t. Check with a tax adviser on what counts.',
            actions: (['Improvement', 'Repair'] as const).map((c) => (
              <Button key={c} variant="secondary" size="small" onClick={() => (saveFacts(fresh, doc.editKey, { counts: c }), say(c === 'Improvement' ? 'It’s in your Improvements now.' : 'Marked as a repair.'))}>
                {c === 'Improvement' ? 'It Improved It' : 'It Fixed It'}
              </Button>
            )),
            quiet: quietOf(countsAskId(doc), `${doc.title}: improvement or repair`, 'It isn’t counted as an improvement.'),
          },
        ]
      : []),
    ...(reminder?.task.amount && doc.tag === 'Insurance' && f.amount && reminder.task.amount !== f.amount
      ? [
          {
            key: 'price',
            tone: 'info' as const,
            icon: 'dollar-sign' as const,
            title: `Your reminder still says ${money(reminder.task.amount)}`,
            detail: `This one is ${money(f.amount)} a year. Your Budget reads the reminder.`,
            actions: (
              <Button variant="secondary" size="small" onClick={() => say(setReminderAmount(fresh, reminder.task, f.amount!))}>
                Change It to {money(f.amount)}
              </Button>
            ),
            quiet: quietOf(`doc-price:${doc.editKey}:${f.amount}`, `${doc.title}: new price`, 'Your reminder and Budget keep the old price.'),
          },
        ]
      : []),
    ...(doc.facts.ends && !hasEnded(doc) && !doc.renewed && !reminder && (endsSoon(doc) || doc.added)
      ? [
          {
            key: 'ends',
            tone: endsSoon(doc) ? ('warning' as const) : ('info' as const),
            icon: 'clock' as const,
            title: `${endsText(doc)}, with no reminder`,
            detail: doc.tag === 'Insurance' ? `Your agent can remind you a week before${f.amount ? `, and put the ${money(f.amount)} in your Budget` : ''}.` : 'Your agent can remind you two weeks before, while you can still make a claim.',
            actions: (
              <Button variant="secondary" size="small" leadingIcon="notification" onClick={() => say(remindBefore(fresh, doc))}>
                Add a Reminder
              </Button>
            ),
            quiet: quietOf(remindId, `${doc.title} ${endsText(doc)?.toLowerCase()}`, 'You won’t be reminded before it ends.'),
          },
        ]
      : []),
  ];

  const elsewhere = (p: Place) => `${p.kind}:${p.id}` !== here;
  const main = mainPlaces(doc).find(elsewhere);
  const places = doc.places.filter(elsewhere);
  const go = (p: Place) => navigate(placePath(p, all));
  const shared = loadShares()[doc.id] ?? [];
  const tool = (icon: IconName, label: string, onClick: () => void, dialog = false) => (
    <Button variant="secondary" size="small" leadingIcon={icon} aria-haspopup={dialog ? 'dialog' : undefined} onClick={onClick}>
      {label}
    </Button>
  );

  return (
    <>
      <Flyout
        label={doc.title}
        head={
          <GlanceTitle title={doc.title} line={[doc.tag, doc.review ? undefined : doc.for].filter(Boolean).join(' · ')}>
            <DocStatus doc={doc} asks={asks.length > 0} />
          </GlanceTitle>
        }
        {...nav}
        notice={
          note?.on === doc.id && (
            <Banner tone="success" title={note.text} onClose={() => setNote(null)}>
              {null}
            </Banner>
          )
        }
        footer={
          <>
            <Button variant="secondary" leadingIcon={url ? 'link' : 'read'} onClick={read}>
              {url ? 'Open Link' : 'Read Document'}
            </Button>
            {main && (
              <Button variant="secondary" onClick={() => go(main)}>
                Open {main.kind}
              </Button>
            )}
          </>
        }
        onClose={onClose}
      >
        {needs.length > 0 && <NeedsCard items={needs} calm={null} />}
        <GlanceCard title={url ? 'The Link' : 'The Document'}>
          <div className="hc-doc-look">
            <button type="button" className="hc-doc-preview" onClick={read} aria-label={url ? `Open ${doc.title} (a web link, in a new tab)` : `Read ${doc.title}`}>
              {url ? (
                <span className="hc-doc-linkcard">
                  <Icon name="link" size={36} />
                  <span className="hc-small">{linkName(url)}</span>
                </span>
              ) : file ? (
                <FilePreview file={file} />
              ) : (
                <DocPage doc={doc} page={1} />
              )}
            </button>
            <div className="hc-doc-look__tools">
              {tool('share', 'Share', () => setLayer('share'), true)}
              {!url && tool('download', 'Download', download)}
              {!url && tool('print', 'Print', print)}
              {tool('edit', 'Edit', () => setLayer('edit'), true)}
              {tool('delete', 'Delete', () => setLayer('delete'), true)}
            </div>
          </div>
        </GlanceCard>
        <GlanceCard title="What It Says">
          <dl className="hc-apf-facts">
            {f.from && <Fact label="From" value={f.from} />}
            {f.date && <Fact label="Date" value={docDay(f.date)} />}
            {f.amount !== undefined && <Fact label="Amount" value={money(f.amount)} />}
            {f.ends && <Fact label={hasEnded(doc) ? 'Ended' : 'Ends'} value={docDay(f.ends)} sub={reminder ? `Reminder set for ${dayLabel(reminder.on, true)}` : undefined} />}
            {doc.renewed && <Fact label="Renewed By" value={doc.renewed.title} />}
            {f.number && <Fact label={doc.tag === 'Permit' ? 'Permit Number' : doc.tag === 'Insurance' ? 'Policy Number' : 'Number'} value={f.number} />}
            {f.status && <Fact label="Permit Status" value={f.status} />}
            {f.counts && <Fact label="For Tax Time" value={f.counts} />}
            <Fact label="Type" value={doc.tag} />
            <Fact label="File" value={url ? 'Web link' : `${fileFormat(file)} · ${file ? '1 file' : `${pageCount(doc)} ${pageCount(doc) === 1 ? 'page' : 'pages'}`}`} />
            {(doc.added || f.found) && <Fact label="Added" value={[f.found, doc.added && (f.found ? 'Today' : 'Today, by you')].filter(Boolean).join(' · ')} />}
            <Fact wide label="Shared With" value={shared.length ? shared.join(', ') : 'Only you'} />
          </dl>
        </GlanceCard>
        {doc.tag === 'Permit' && f.status && (
          <GlanceCard title="Permit Progress">
            <ol className="hc-doc-steps">
              {PERMIT_STATUSES.map((s, n) => {
                const at = PERMIT_STATUSES.indexOf(f.status!);
                return <TimelineStep key={s} title={s} state={n < at || f.status === 'Closed' ? 'done' : n === at ? 'current' : 'upcoming'} />;
              })}
            </ol>
          </GlanceCard>
        )}
        {!review && (places.length > 0 || !doc.places.length) && (
          <GlanceCard title={places.length < doc.places.length ? 'Also Belongs To' : 'Belongs To'}>
            {places.length ? (
              <ul className="hc-apf-list">
                {places.map((p) => (
                  <li key={`${p.kind}:${p.id}`}>
                    <button type="button" className="hc-apf-row hc-focus-ring" onClick={() => go(p)}>
                      <Icon name={PLACE_ICON[p.kind]} size={20} />
                      <span>
                        <span className="hc-medium-semibold">{p.label}</span>
                        <span className="hc-small hc-muted">{[p.kind, p.sub].filter(Boolean).join(' · ')}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hc-medium">The whole home. Edit it to link it to a room, an appliance or a project.</p>
            )}
          </GlanceCard>
        )}
      </Flyout>
      {/* Beside the flyout, not in it: its arrow keys and Esc stay out of the pop-ups */}
      {layer === 'read' && <Reader doc={doc} file={file} onClose={() => setLayer(null)} />}
      {layer === 'share' && <ShareDialog docs={[doc]} onShare={(names) => (shareDocuments([doc], names), setLayer(null), say(`Shared with ${names.join(', ')}. They get a view-only link.`))} onClose={() => setLayer(null)} />}
      {layer === 'delete' && <DeleteDocsDialog docs={[doc]} onDelete={() => (removeDocs(fresh, [doc], tasks), onClose())} onCancel={() => setLayer(null)} />}
      {layer === 'pick' && review && (
        <FormDialog
          title="What Is It For?"
          fields={[{ key: 'item', label: 'Appliance', field: { kind: 'select', options: items.map((i) => i.name) } }]}
          values={{ item: '' }}
          submitLabel="File It"
          onSave={(v) => {
            answerReview(fresh, review.id, { item: items.find((i) => i.name === v.item)?.id });
            setLayer(null);
            say(`Filed with ${v.item}.`);
          }}
          onCancel={() => setLayer(null)}
        />
      )}
      {layer === 'edit' && (
        <EditDocumentDialog
          doc={doc}
          current={url ? { kind: 'link', url } : { kind: 'file', name: file?.name ?? `${doc.title}.pdf`, meta: file || doc.added ? 'Current file' : 'Sample document' }}
          onSave={(change) => {
            setLayer(null);
            void saveDocument(fresh, doc, change, tasks).then((id) => {
              setVersion((v) => v + 1);
              setNote({ on: id, text: 'Saved your changes.' });
              if (id !== doc.id) onOpen(id);
            });
          }}
          onCancel={() => setLayer(null)}
        />
      )}
      {printing && (
        <div ref={pages} hidden>
          {Array.from({ length: pageCount(doc) }, (_, i) => (
            <DocPage key={i} doc={doc} page={i + 1} large />
          ))}
        </div>
      )}
    </>
  );
}
