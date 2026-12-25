import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { vendors } from '../../data/sample';
import { loadDocFile } from '../../prototype/docFiles';
import { useNewUser } from '../../prototype/newUser';
import { loadJson, saveJson } from '../../prototype/store';
import { listJoin, plural } from '../../format';
import { FormDialog } from '../../shells/EditDialog';
import { Section } from './_add-warranty-dialog';
import { EditDocumentDialog } from './_c24-add-document';
import { applyDocEdits, deleteDocuments, docEditKey, docTypeTone, editDocument, useDocEditsChanged } from './_doc-edits';
import { linkName } from './_task-attachments';
import { linkedLabel, loadLinkedDocs } from './_linked-docs';
import './_add-warranty-dialog.css';
import './_document-dialog.css';

/**
 * Review change: clicking a document anywhere (the Documents page C24, a room's Documents tab C64, an appliance's C23)
 * opens this pop-up instead of nothing (or the appliance):
 * - a preview of the document: the file itself when it was added with Add Document (an image or a PDF, kept in this
 *   browser: prototype/docFiles.ts), else a drawn page for the sample documents (a receipt's lines and total, a manual's
 *   contents, a warranty's cover …); clicking it, or Read, opens the reader (page by page, zoom)
 * - its details: type, what it's for, date, from, amount, pages, file and who it's shared with
 * - Read, Print, Download and Share; Share picks household members, pros or an email and copies a view-only link
 *   (prototype: nothing is sent; who it was shared with is kept for the session)
 * - review change: an edit icon beside Details opens Edit Document, filled in like Add Document (file with Replace file,
 *   Name, Type, Linked To for a document you added); Delete in the footer, asking first (_doc-edits.ts keeps changes and
 *   deletions for every page)
 * Not a screen.
 */
export type DocView = {
  /** Keeps the document's shares; also the file's key for documents added with Add Document ("doc-…") */
  id: string;
  title: string;
  tag: string;
  tone: StatusTone;
  /** What it's for: an appliance, a room, "Whole home" */
  for: string;
  /** Its list line, e.g. "Zephyrline HVAC · $149 · Mar 12, 2025" or "234 KB · added today" */
  meta: string;
  /** Review change: what changes and deletions know it by (_doc-edits.ts), from the list it came from */
  editKey?: string;
};

export type Kept = { url: string; type: string; name: string };

const SHARES_KEY = 'hc-doc-shares';
const loadShares = (): Record<string, string[]> => loadJson<Record<string, string[]>>('session', SHARES_KEY, {});

/** Review change: keeps who each document is shared with (one document from its pop-up, several from the table) */
export function shareDocuments(docs: DocView[], names: string[]) {
  const all = loadShares();
  for (const d of docs) all[d.id] = [...new Set([...(all[d.id] ?? []), ...names])];
  saveJson('session', SHARES_KEY, all);
}

/**
 * Review change: downloads the documents that have a file (added with Add Document); the sample documents have none.
 * Returns the line to show, e.g. "Downloaded 2 documents. 3 are samples with no file to download."
 */
export async function downloadDocuments(docs: DocView[]): Promise<string> {
  const files = await Promise.all(docs.map((d) => loadDocFile(d.id)));
  let done = 0;
  files.forEach((f, i) => {
    if (!f) return;
    // staggered, so the browser takes each one
    setTimeout(() => {
      const a = document.createElement('a');
      a.href = f.url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(f.url), 1000);
    }, i * 250);
    done += 1;
  });
  const samples = docs.length - done;
  if (!done) return `${samples === 1 ? 'This is a sample document' : `These are ${samples} sample documents`}, so there’s no file to download. In the app this saves ${samples === 1 ? 'the PDF' : 'them as a zip'}.`;
  return `Downloaded ${plural(done, 'document')}.${samples ? ` ${samples === 1 ? '1 is a sample' : `${samples} are samples`} with no file to download.` : ''}`;
}

/**
 * Review change: bulk Download, Share and Delete for documents picked in a table (Documents, a room's Documents): the bar's
 * buttons, the share pop-up, and the line saying what was done
 */
export function useDocBulk() {
  const fresh = useNewUser() === 'homeowner';
  const [sharing, setSharing] = useState<{ docs: DocView[]; clear: () => void } | null>(null);
  // Review change: Delete for the picked documents, asking first
  const [deleting, setDeleting] = useState<{ docs: DocView[]; clear: () => void } | null>(null);
  const [note, setNote] = useState<string>();
  const actions = (docs: DocView[], clear: () => void) => (
    <>
      <Button variant="secondary" size="small" leadingIcon="download" onClick={() => void downloadDocuments(docs).then(setNote)}>
        Download
      </Button>
      <Button variant="secondary" size="small" leadingIcon="share" onClick={() => setSharing({ docs, clear })}>
        Share
      </Button>
      <Button variant="secondary" size="small" leadingIcon="delete" onClick={() => setDeleting({ docs, clear })}>
        Delete
      </Button>
    </>
  );
  const dialog = deleting ? (
    <DeleteDocsDialog
      docs={deleting.docs}
      onCancel={() => setDeleting(null)}
      onDelete={() => {
        deleteDocuments(fresh, deleting.docs.map((d) => d.editKey ?? docEditKey(d)));
        setNote(`Deleted ${deleting.docs.length === 1 ? deleting.docs[0].title : `${deleting.docs.length} documents`}.`);
        deleting.clear();
        setDeleting(null);
      }}
    />
  ) : sharing && (
    <ShareDialog
      docs={sharing.docs}
      onClose={() => setSharing(null)}
      onShare={(names) => {
        shareDocuments(sharing.docs, names);
        setNote(`Shared ${sharing.docs.length === 1 ? sharing.docs[0].title : `${sharing.docs.length} documents`} with ${listJoin(names)}. They get a view-only link.`);
        sharing.clear();
        setSharing(null);
      }}
    />
  );
  const noteLine = note && (
    <p className="hc-small hc-doc-bulk-note" role="status">
      {note}
    </p>
  );
  return { actions, dialog, note: noteLine };
}

/** Household people and pros a document can be shared with (C35's household, the sample pros) */
const PEOPLE = ['Jennifer Parker', 'George McFly', 'Lorraine McFly'];
const PROS = vendors.filter((v) => v.inNetwork).map((v) => v.name);

/** What the list line tells about the document */
function parse(d: DocView) {
  const parts = d.meta.split(' · ').map((p) => p.trim());
  const amount = parts.find((p) => /^\$[\d,.]+/.test(p));
  const date = parts.find((p) => /\b(19|20)\d{2}\b/.test(p) && !/^\$/.test(p))?.replace(/^(from email|From email)\s*·?\s*/i, '');
  const pages = Number(parts.find((p) => /\d+ pages?/.test(p))?.match(/\d+/)?.[0] ?? 0);
  const size = parts.find((p) => /\d\s?(KB|MB)$/i.test(p));
  const from = parts.find((p) => p !== amount && p !== date && p !== size && !/pages?$|from email|added|^ends/i.test(p) && !/\b(19|20)\d{2}\b/.test(p));
  const ends = parts.find((p) => /^ends/i.test(p));
  return { amount, date, pages, size, from, ends };
}

/**
 * Review change: when and by whom a document was added. A document added with Add Document keeps its time in its id
 * ("doc-" + the time in base 36), added by you; the sample documents get a steady made-up time on their own date
 * (or one in 2024 when they have none), added by the pro who sent them, by the email import, or by you.
 */
/** Review change: the file's format for Document Type: PDF, Word, Excel or an image, from the kept file (the sample
 *  documents are PDFs) */
function fileFormat(file: Kept | null): string {
  const ext = file?.name.split('.').pop()?.toLowerCase() ?? '';
  const type = file?.type ?? '';
  if (/^docx?$|^rtf$/.test(ext) || /word/.test(type)) return 'Word';
  if (/^xlsx?$|^csv$/.test(ext) || /sheet|excel|csv/.test(type)) return 'Excel';
  if (/^(jpe?g|png|heic|gif|webp)$/.test(ext) || type.startsWith('image/')) return `Image (${(ext || type.split('/')[1] || 'image').toUpperCase()})`;
  if (/^txt$/.test(ext) || type === 'text/plain') return 'Text';
  return 'PDF';
}

function addedInfo(d: DocView, p: ReturnType<typeof parse>): { at: string; by: string } {
  const fmt = (t: Date) =>
    `${t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} at ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const kept = /^doc-([0-9a-z]+)$/.exec(d.id);
  const ms = kept ? parseInt(kept[1], 36) : NaN;
  if (kept && ms > Date.UTC(2020, 0, 1)) return { at: fmt(new Date(ms)), by: 'You' };
  let h = 0;
  for (const c of d.id + d.title) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const seen = p.date ? new Date(p.date) : null;
  const base = seen && !Number.isNaN(seen.getTime()) ? seen : new Date(2024, h % 12, 1);
  if (!p.date || !/\d{1,2},/.test(p.date)) base.setDate(1 + (h % 28));
  base.setHours(8 + (h % 11), (h >>> 4) % 60);
  const by = /from email/i.test(d.meta) ? 'HouseCue (from your email)' : p.from ?? 'You';
  return { at: fmt(base), by };
}

export const pageCount = (d: DocView) => {
  const { pages } = parse(d);
  if (pages) return pages;
  return d.tag === 'Manual' ? 24 : d.tag === 'Warranty' || d.tag === 'Inspection' ? 4 : 1;
};

/** Grey lines standing in for running text on a drawn page */
const Lines = ({ n, short }: { n: number; short?: boolean }) => (
  <div className="hc-doc-page__lines" aria-hidden>
    {Array.from({ length: n }, (_, i) => (
      <span key={i} style={{ width: `${short ? 40 + ((i * 17) % 35) : 70 + ((i * 13) % 30)}%` }} />
    ))}
  </div>
);

/** A drawn page of a sample document (they have no file): its first page shows what kind of document it is */
export function DocPage({ doc, page, large }: { doc: DocView; page: number; large?: boolean }) {
  const p = parse(doc);
  const issuer = p.from ?? (doc.tag === 'Permit' ? 'City of Phoenix' : doc.tag === 'Inspection' ? 'Sonoran Home Inspections' : doc.title.split(' ')[0]);
  const total = pageCount(doc);
  let body: ReactNode;
  if (page > 1) {
    body = (
      <>
        <p className="hc-doc-page__h">Section {page - 1}</p>
        <Lines n={large ? 16 : 9} />
        <Lines n={large ? 8 : 4} short />
      </>
    );
  } else if (doc.tag === 'Receipt' || doc.tag === 'Invoice') {
    const amount = p.amount ?? '$0';
    body = (
      <>
        <dl className="hc-doc-page__meta">
          <div><dt>{doc.tag === 'Invoice' ? 'Invoice for' : 'Sold to'}</dt><dd>Marty McFly</dd></div>
          <div><dt>Date</dt><dd>{p.date ?? '—'}</dd></div>
        </dl>
        <table className="hc-doc-page__items">
          <thead>
            <tr><th>Item</th><th>Amount</th></tr>
          </thead>
          <tbody>
            <tr><td>{doc.title.replace(/\s*(receipt|invoice)$/i, '')}</td><td>{amount}</td></tr>
            <tr><td>Tax</td><td>Included</td></tr>
          </tbody>
          <tfoot>
            <tr><th>Total</th><th>{amount}</th></tr>
          </tfoot>
        </table>
        <p className="hc-doc-page__note">{doc.tag === 'Invoice' ? 'Paid in full. Thank you for your business.' : 'Keep this receipt for your warranty.'}</p>
      </>
    );
  } else if (doc.tag === 'Manual') {
    body = (
      <>
        <p className="hc-doc-page__h">Contents</p>
        <ol className="hc-doc-page__toc">
          {['Safety', 'Installation', 'Using it', 'Care and cleaning', 'Troubleshooting', 'Warranty'].map((s, i) => (
            <li key={s}><span>{s}</span><span>{2 + i * 4}</span></li>
          ))}
        </ol>
      </>
    );
  } else if (doc.tag === 'Warranty') {
    body = (
      <>
        <p className="hc-doc-page__h">Limited warranty</p>
        <dl className="hc-doc-page__meta">
          <div><dt>Covers</dt><dd>{doc.for}</dd></div>
          <div><dt>Coverage</dt><dd>{p.ends ? p.ends[0].toUpperCase() + p.ends.slice(1) : 'See terms'}</dd></div>
        </dl>
        <Lines n={large ? 10 : 6} />
      </>
    );
  } else if (doc.tag === 'Permit') {
    body = (
      <>
        <p className="hc-doc-page__h">Permit approved</p>
        <dl className="hc-doc-page__meta">
          <div><dt>Permit no.</dt><dd>PHX-{(doc.title.length * 7919).toString().slice(0, 6)}</dd></div>
          <div><dt>Issued</dt><dd>{p.date ?? '—'}</dd></div>
          <div><dt>Status</dt><dd>Final inspection passed</dd></div>
        </dl>
        <Lines n={large ? 8 : 5} />
      </>
    );
  } else if (doc.tag === 'Inspection') {
    body = (
      <>
        <p className="hc-doc-page__h">Summary</p>
        <ul className="hc-doc-page__list">
          <li>Roof: serviceable, some granule loss</li>
          <li>AC / Heat Pump: working, nearing end of life</li>
          <li>Water heater: working, flush yearly</li>
          <li>Electrical: no safety issues found</li>
        </ul>
        <Lines n={large ? 8 : 4} />
      </>
    );
  } else {
    body = <Lines n={large ? 18 : 10} />;
  }
  return (
    <div className={`hc-doc-page${large ? ' hc-doc-page--large' : ''}`}>
      <div className="hc-doc-page__head">
        <span className="hc-doc-page__issuer">{issuer}</span>
        <span className="hc-doc-page__kind">{doc.tag}</span>
      </div>
      {page === 1 && <p className="hc-doc-page__title">{doc.title}</p>}
      {body}
      <p className="hc-doc-page__foot">
        Page {page} of {total}
      </p>
    </div>
  );
}

/** The file itself, when one was kept: an image, a PDF, or a note that it can't be shown here */
export function FilePreview({ file, large }: { file: Kept; large?: boolean }) {
  if (file.type.startsWith('image/')) return <img className={`hc-doc-file${large ? ' hc-doc-file--large' : ''}`} src={file.url} alt={file.name} />;
  if (file.type === 'application/pdf') return <iframe className={`hc-doc-file hc-doc-file--pdf${large ? ' hc-doc-file--large' : ''}`} src={file.url} title={file.name} />;
  return (
    <div className="hc-doc-file hc-doc-file--none">
      <Icon name="document" size={36} />
      <p className="hc-medium">{file.name}</p>
      <p className="hc-small hc-muted">This file type can’t be previewed here. Download it to open it.</p>
    </div>
  );
}

/** Read: the document full size, a page at a time, with zoom */
function Reader({ doc, file, onClose }: { doc: DocView; file: Kept | null; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const total = file ? 1 : pageCount(doc);
  return (
    <FormDialog title={doc.title} width="wide" fields={[]} values={{}} countsAsEdit={false} submitLabel="Done" cancelLabel={null} onSave={onClose} onCancel={onClose}>
      <div className="hc-doc-reader">
        <div className="hc-doc-reader__bar">
          <div className="hc-doc-reader__group">
            <Button variant="secondary" size="small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span className="hc-small" aria-live="polite">
              Page {page} of {total}
            </span>
            <Button variant="secondary" size="small" disabled={page >= total} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
          <div className="hc-doc-reader__group">
            <Button variant="secondary" size="small" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)} aria-label="Zoom out">
              −
            </Button>
            <span className="hc-small">{zoom * 100}%</span>
            <Button variant="secondary" size="small" disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.5)} aria-label="Zoom in">
              +
            </Button>
          </div>
        </div>
        <div className="hc-doc-reader__view">
          <div className="hc-doc-reader__zoom" style={{ width: `${zoom * 100}%` }}>
            {file ? <FilePreview file={file} large /> : <DocPage doc={doc} page={page} large />}
          </div>
        </div>
      </div>
    </FormDialog>
  );
}

/** Share: household members, pros or an email get a view-only link (prototype: nothing is sent) */
// Review change: shares one document (from its pop-up) or several (picked in the Documents table)
export function ShareDialog({ docs, onShare, onClose }: { docs: DocView[]; onShare: (names: string[]) => void; onClose: () => void }) {
  const doc = docs[0];
  const many = docs.length > 1;
  const [picked, setPicked] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const link = `https://housecue.ai/d/${doc.id.replace(/[^a-z0-9-]/gi, '').slice(0, 24)}`;
  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  const copy = () => {
    void navigator.clipboard?.writeText(link).catch(() => undefined);
    setCopied(true);
  };
  return (
    <FormDialog
      title={many ? `Share ${docs.length} Documents` : 'Share Document'}
      description={many ? (docs.length > 3 ? `${docs.slice(0, 2).map((d) => d.title).join(', ')} and ${docs.length - 2} more` : listJoin(docs.map((d) => d.title))) : doc.title}
      width="wide"
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel="Share"
      beforeSave={() => {
        const to = [...picked, ...(email.trim() ? [email.trim()] : [])];
        if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
          setError('Enter an email like name@example.com');
          return false;
        }
        if (!to.length) {
          setError('Choose someone to share with, or enter an email');
          return false;
        }
        return true;
      }}
      onSave={() => onShare([...picked, ...(email.trim() ? [email.trim()] : [])])}
      onCancel={onClose}
    >
      <div className="hc-warranty-form">
        <Section id="hc-doc-share-household" title="Your Household">
          <ChipGroup aria-label="Household">
            {PEOPLE.map((n) => (
              <Chip key={n} size="small" selected={picked.includes(n)} aria-pressed={picked.includes(n)} onClick={() => toggle(n)}>
                {n}
              </Chip>
            ))}
          </ChipGroup>
        </Section>
        <Section id="hc-doc-share-pros" title="Your Pros">
          <ChipGroup aria-label="Pros">
            {PROS.map((n) => (
              <Chip key={n} size="small" selected={picked.includes(n)} aria-pressed={picked.includes(n)} onClick={() => toggle(n)}>
                {n}
              </Chip>
            ))}
          </ChipGroup>
        </Section>
        <Section id="hc-doc-share-email" title="Someone Else">
          <Input
            label="Email" required={!picked.length}
            type="email"
            placeholder="name@example.com"
            value={email}
            onValueChange={(v) => {
              setEmail(v);
              setError(undefined);
            }}
            error={error}
          />
        </Section>
        <Section id="hc-doc-share-link" title="Or Copy a Link">
          <div className="hc-doc-share-link">
            <Input label="View-only link" hideLabel value={link} readOnly />
            <Button variant="secondary" size="small" leadingIcon={copied ? 'check' : undefined} onClick={copy}>
              {copied ? 'Copied' : 'Copy Link'}
            </Button>
          </div>
          <p className="hc-small hc-muted">Anyone with the link can view {many ? 'these documents' : 'this document'} for 7 days. They can’t change {many ? 'them' : 'it'}.</p>
        </Section>
      </div>
    </FormDialog>
  );
}

export function DocumentDialog({
  doc: docIn,
  onClose,
  onOpenAppliance,
  siblings,
  onGo,
}: {
  doc: DocView;
  onClose: () => void;
  onOpenAppliance?: () => void;
  /** Review change: the documents around it (the list or table it was opened from, in its order) for Previous and Next */
  siblings?: DocView[];
  onGo?: (doc: DocView) => void;
}) {
  // Review change: shows the document as it is now (renamed, retyped or relinked in Edit; _doc-edits.ts)
  useDocEditsChanged();
  const fresh = useNewUser() === 'homeowner';
  // Review change: a sample document relinked in Edit becomes one of yours, under a new key (_doc-edits.ts)
  const [movedTo, setMovedTo] = useState<string>();
  const key = movedTo ?? docIn.editKey ?? docEditKey(docIn);
  const added = key.startsWith('doc-') ? loadLinkedDocs(fresh).find((d) => d.id === key) : undefined;
  const edited = applyDocEdits([{ ...docIn, editKey: key }])[0];
  const doc: DocView = added
    ? { id: added.id, title: added.title, tag: added.type, tone: docTypeTone(added.type) as StatusTone, for: linkedLabel(added.links), meta: `${added.size} · ${added.added}`, editKey: added.id }
    : { ...(edited ?? docIn), tone: (edited ?? docIn).tone as StatusTone };
  // Review change: a document can be a web link (Add Document's or Edit Document's Add Link)
  const url = added ? added.url : edited?.url;
  const openLink = () => url && window.open(url, '_blank', 'noopener');
  const [file, setFile] = useState<Kept | null>(null);
  // Review change: Edit (the icon beside Details) opens Edit Document in the pop-up's place, as Read and Share do
  const [layer, setLayer] = useState<'read' | 'share' | 'delete' | 'edit' | null>(null);
  // A replaced file is read again
  const [fileVersion, setFileVersion] = useState(0);
  const [shared, setShared] = useState<string[]>(() => loadShares()[doc.id] ?? []);
  const [note, setNote] = useState<string>();
  const [printing, setPrinting] = useState(false);
  const printPages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    let url: string | undefined;
    void loadDocFile(key).then((f) => {
      url = f?.url;
      if (live) setFile(f);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, fileVersion]);
  // Another document (Previous / Next) starts fresh: its own shares, no note, the pop-up itself
  useEffect(() => {
    setMovedTo(undefined);
    setShared(loadShares()[docIn.id] ?? []);
    setNote(undefined);
    setLayer(null);
  }, [docIn.id]);
  // Print: the drawn pages (all of them) or the image or PDF, in the browser's print dialog
  useEffect(() => {
    if (!printing) return;
    const html = printPages.current?.innerHTML ?? '';
    setPrinting(false);
    printHtml(doc.title, html);
    setNote('Opened the print dialog.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printing]);
  const print = () => {
    if (url) return setNote('This document is a web link. Open it, then print it from that page.');
    if (!file) {
      setPrinting(true);
      return;
    }
    if (file.type === 'application/pdf') {
      printUrl(file.url);
      setNote('Opened the print dialog.');
    } else if (file.type.startsWith('image/')) {
      printHtml(doc.title, `<img src="${file.url}" alt="" style="max-width:100%">`);
      setNote('Opened the print dialog.');
    } else setNote('This file type can’t be printed here. Download it, then print it from your computer.');
  };

  const p = parse(doc);
  const download = () => {
    if (url) return setNote('This document is a web link, so there’s no file to download. Open it to save the page.');
    if (!file) {
      setNote('This is a sample document, so there’s no file to download. In the app this saves the PDF.');
      return;
    }
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name;
    a.click();
    setNote(`Downloaded ${file.name}`);
  };
  const share = (names: string[]) => {
    shareDocuments([doc], names);
    setShared(loadShares()[doc.id] ?? []);
    setLayer(null);
    setNote(`Shared with ${names.join(', ')}. They get a view-only link.`);
  };

  // Review change: For links to the appliance when there is one
  const addedAt = addedInfo(doc, p);
  // Review change: For, Document Type (the file's format), Pages, Last Modified, Modified By, Shared With
  const details: [string, ReactNode][] = [
    [
      'For',
      onOpenAppliance ? (
        <Button variant="link" size="small" className="hc-doc-for" onClick={onOpenAppliance}>
          {doc.for} <span aria-hidden>→</span>
        </Button>
      ) : (
        doc.for
      ),
    ],
    ['Type', doc.tag],
    ['Document Type', url ? 'Web link' : fileFormat(file)],
    url
      ? [
          'Link',
          <a key="link" className="hc-doc-for" href={url} target="_blank" rel="noopener noreferrer">
            {linkName(url)}
          </a>,
        ]
      : ['Pages', file ? '1' : String(pageCount(doc))],
    ['Last Modified', addedAt.at],
    ['Modified By', addedAt.by],
    ['Shared With', shared.length ? shared.join(', ') : <span className="hc-muted">Only you</span>],
  ];

  // Read, Share and Delete take the pop-up's place, and closing them comes back to it (as the warranty pop-up's Edit does)
  if (layer === 'read' && !url) return <Reader doc={doc} file={file} onClose={() => setLayer(null)} />;
  if (layer === 'share') return <ShareDialog docs={[doc]} onShare={share} onClose={() => setLayer(null)} />;
  if (layer === 'delete')
    return (
      <DeleteDocsDialog
        docs={[doc]}
        onDelete={() => {
          deleteDocuments(fresh, [key]);
          onClose();
        }}
        onCancel={() => setLayer(null)}
      />
    );
  if (layer === 'edit')
    return (
      <EditDocumentDialog
        title={doc.title}
        type={doc.tag}
        current={
          url
            ? { kind: 'link', url }
            : { kind: 'file', name: file?.name ?? `${doc.title}.pdf`, meta: file ? 'Current file' : added ? `${added.size} · current file` : 'Sample document · current file' }
        }
        links={added ? added.links : null}
        forLabel={doc.for}
        onCancel={() => setLayer(null)}
        onSave={(change) => {
          // A new file is kept under the document's key, so it shows here and wherever it's listed; a sample document
          // given other links carries on as one of yours
          void editDocument(fresh, key, change, added ? undefined : { meta: doc.meta }).then((k) => {
            if (k !== key) setMovedTo(k);
            setFileVersion((v) => v + 1);
          });
          setLayer(null);
          setNote('Saved your changes.');
        }}
      />
    );

  // Review change: round Previous and Next arrows on either side of the pop-up, halfway down; past the last document it
  // starts again at the first (and back from the first goes to the last)
  const at = siblings ? siblings.findIndex((d) => d.id === doc.id) : -1;
  const n = siblings?.length ?? 0;
  const sides =
    onGo && at >= 0 && n > 1
      ? { onPrev: () => onGo(siblings![(at - 1 + n) % n]), onNext: () => onGo(siblings![(at + 1) % n]), prevLabel: 'Previous document', nextLabel: 'Next document' }
      : undefined;
  return (
    <>
      <FormDialog
        title={doc.title}
        titleAside={<StatusPill label={doc.tag} tone={doc.tone} />}
        width="wide"
        fields={[]}
        values={{}}
        countsAsEdit={false}
        submitLabel="Done"
        cancelLabel={null}
        extraAction={{ label: 'Delete', onClick: () => setLayer('delete') }}
        sides={sides}
        onSave={onClose}
        onCancel={onClose}
      >
        <div className="hc-doc-dialog">
          <div className="hc-doc-media">
            <button type="button" className="hc-doc-preview" onClick={() => (url ? openLink() : setLayer('read'))} aria-label={url ? `Open ${doc.title} (a web link, in a new tab)` : `Read ${doc.title}`}>
              {url ? (
                <span className="hc-doc-linkcard">
                  <Icon name="link" size={36} />
                  <span className="hc-medium">{linkName(url)}</span>
                  <span className="hc-small hc-muted">Web link · opens in a new tab</span>
                </span>
              ) : file ? (
                <FilePreview file={file} />
              ) : (
                <DocPage doc={doc} page={1} />
              )}
              <span className="hc-doc-preview__hint hc-small-semibold">
                <Icon name={url ? 'link' : 'read'} size={16} /> {url ? 'Open' : 'Read'}
              </span>
            </button>
            {/* Review change: Read, Print, Download and Share as icon buttons under the page, each named in a tip on hover
                or focus */}
            <div className="hc-doc-tools" role="toolbar" aria-label="Document actions">
              {(
                [
                  ['read', url ? 'Open the link' : 'Read', () => (url ? openLink() : setLayer('read'))],
                  ['print', 'Print', print],
                  ['download', 'Download', download],
                  ['share', 'Share', () => setLayer('share')],
                ] as const
              ).map(([icon, tip, onClick]) => (
                <span key={icon} className="hc-doc-tool" data-tip={tip}>
                  <Button variant="secondary" icon={icon} aria-label={tip} onClick={onClick} />
                </span>
              ))}
            </div>
          </div>
          <div className="hc-doc-side">
            {note && (
              <p className="hc-small hc-doc-note" role="status">
                {note}
              </p>
            )}
            <div className="hc-warranty-form">
              <section className="hc-warranty-section" aria-labelledby="hc-doc-details">
                {/* Review change: Details with an edit icon beside it (was Details and Edit tabs): it opens Edit Document,
                    filled in, like Add Document */}
                <div className="hc-doc-details-head">
                  <h3 id="hc-doc-details" className="hc-warranty-section__title hc-small-semibold">
                    Details
                  </h3>
                  <span className="hc-doc-tool" data-tip="Edit">
                    <Button variant="secondary" size="small" icon="edit" aria-label="Edit document" onClick={() => setLayer('edit')} />
                  </span>
                </div>
                {/* the details one field a line, stacked (no Ask Agent: the floating agent icon is on every page) */}
                <dl className="hc-warranty-details hc-doc-details">
                  {details.map(([k, v]) => (
                    <div key={k} className="hc-warranty-details__row">
                      <dt className="hc-small hc-muted">{k}</dt>
                      <dd className="hc-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          </div>
        </div>
      </FormDialog>
      {printing && (
        <div ref={printPages} hidden>
          {Array.from({ length: pageCount(doc) }, (_, i) => (
            <DocPage key={i} doc={doc} page={i + 1} large />
          ))}
        </div>
      )}
    </>
  );
}

/** Review change: prints HTML (the drawn pages or an image) in a hidden frame, with the app's styles */
function printHtml(title: string, body: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map((s) => s.outerHTML).join('');
  const d = frame.contentDocument!;
  d.open();
  d.write(
    `<!doctype html><html><head><base href="${location.href}"><title>${title.replace(/</g, '&lt;')}</title>${styles}<style>body{margin:0;background:#fff}.hc-doc-page{break-after:page;box-shadow:none;margin:0 auto 24px;max-width:720px}</style></head><body>${body}</body></html>`,
  );
  d.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 300);
}

/** Review change: prints a PDF (a kept file) through a hidden frame */
function printUrl(url: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.src = url;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60000);
  };
  document.body.appendChild(frame);
}

/** Review change: Delete asks first: one document from its pop-up, or the ones picked in a table */
export function DeleteDocsDialog({ docs, onDelete, onCancel }: { docs: DocView[]; onDelete: () => void; onCancel: () => void }) {
  const many = docs.length > 1;
  return (
    <FormDialog
      title={many ? `Delete ${docs.length} Documents?` : 'Delete Document?'}
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel={many ? `Delete ${docs.length} Documents` : 'Delete Document'}
      submitVariant="destructive"
      onSave={onDelete}
      onCancel={onCancel}
    >
      <p className="hc-medium">
        {many ? (docs.length > 3 ? `${docs.slice(0, 2).map((d) => d.title).join(', ')} and ${docs.length - 2} more` : listJoin(docs.map((d) => d.title))) : docs[0].title}{' '}
        {many ? 'are' : 'is'} removed from Documents and from every room, appliance and project {many ? 'they’re' : 'it’s'} on, with {many ? 'their files' : 'its file'}.{' '}
        <strong>This can’t be undone.</strong>
      </p>
    </FormDialog>
  );
}
