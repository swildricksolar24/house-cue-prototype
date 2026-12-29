import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { vendors } from '../../data/sample';
import { loadDocFile } from '../../prototype/docFiles';
import { loadJson, saveJson } from '../../prototype/store';
import { listJoin, plural } from '../../format';
import { FormDialog } from '../../shells/EditDialog';
import { Section } from './_add-warranty-dialog';
import { removeDocs, type Facts, type HomeDoc, type HomeDocs } from './_documents';
import './_add-warranty-dialog.css';
import './_document-dialog.css';

/**
 * Review change: what a document's flyout (_document-flyout.tsx) and the documents table's selection bar share: the
 * document's page (the file itself when one was kept, prototype/docFiles.ts, else a drawn page), Read a page at a time with
 * zoom, Share (household, pros, an email, or a view-only link; nothing is sent), Delete (asks first), Download and Print.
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
  /** What it says (_documents.ts), for the drawn page */
  facts?: Facts;
};

export type Kept = { url: string; type: string; name: string };

const SHARES_KEY = 'hc-doc-shares';
export const loadShares = (): Record<string, string[]> => loadJson<Record<string, string[]>>('session', SHARES_KEY, {});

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
export function useDocBulk({ fresh, tasks }: Pick<HomeDocs, 'fresh' | 'tasks'>) {
  const [sharing, setSharing] = useState<{ docs: HomeDoc[]; clear: () => void } | null>(null);
  // Review change: Delete for the picked documents, asking first
  const [deleting, setDeleting] = useState<{ docs: HomeDoc[]; clear: () => void } | null>(null);
  const [note, setNote] = useState<string>();
  const actions = (docs: HomeDoc[], clear: () => void) => (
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
        removeDocs(fresh, deleting.docs, tasks);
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

/** Review change: the file's format for Document Type: PDF, Word, Excel or an image, from the kept file (the sample
 *  documents are PDFs) */
export function fileFormat(file: Kept | null): string {
  const ext = file?.name.split('.').pop()?.toLowerCase() ?? '';
  const type = file?.type ?? '';
  if (/^docx?$|^rtf$/.test(ext) || /word/.test(type)) return 'Word';
  if (/^xlsx?$|^csv$/.test(ext) || /sheet|excel|csv/.test(type)) return 'Excel';
  if (/^(jpe?g|png|heic|gif|webp)$/.test(ext) || type.startsWith('image/')) return `Image (${(ext || type.split('/')[1] || 'image').toUpperCase()})`;
  if (/^txt$/.test(ext) || type === 'text/plain') return 'Text';
  return 'PDF';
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
  const issuer = p.from ?? (doc.tag === 'Permit' ? 'City of Phoenix' : doc.tag === 'Inspection' ? 'Sonoran Home Inspections' : doc.title);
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
  } else if (doc.tag === 'Insurance') {
    body = (
      <>
        <p className="hc-doc-page__h">Homeowners policy</p>
        <dl className="hc-doc-page__meta">
          <div><dt>Policy no.</dt><dd>{doc.facts?.number ?? '—'}</dd></div>
          <div><dt>Premium</dt><dd>{p.amount ? `${p.amount} a year` : '—'}</dd></div>
          <div><dt>Starts</dt><dd>{p.date ?? '—'}</dd></div>
          <div><dt>Coverage</dt><dd>{p.ends ?? 'See terms'}</dd></div>
        </dl>
        <Lines n={large ? 10 : 6} />
      </>
    );
  } else if (doc.tag === 'Permit') {
    body = (
      <>
        <p className="hc-doc-page__h">Permit approved</p>
        <dl className="hc-doc-page__meta">
          <div><dt>Permit no.</dt><dd>{doc.facts?.number ?? '—'}</dd></div>
          <div><dt>Issued</dt><dd>{p.date ?? '—'}</dd></div>
          <div><dt>Status</dt><dd>{doc.facts?.status === 'Closed' ? 'Final inspection passed' : (doc.facts?.status ?? '—')}</dd></div>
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
export function Reader({ doc, file, onClose }: { doc: DocView; file: Kept | null; onClose: () => void }) {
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

/** Review change: prints HTML (the drawn pages or an image) in a hidden frame, with the app's styles */
export function printHtml(title: string, body: string) {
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
export function printUrl(url: string) {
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
