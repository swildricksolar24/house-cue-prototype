import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { vendors } from '../../data/sample';
import { loadDocFile } from '../../prototype/docFiles';
import { useFlow } from '../../prototype/flow';
import { loadJson, saveJson } from '../../prototype/store';
import { FormDialog } from '../../shells/EditDialog';
import { Section } from './_add-warranty-dialog';
import './_add-warranty-dialog.css';
import './_document-dialog.css';

/**
 * Review change: clicking a document anywhere (the Documents page C24, a room's Documents tab C64, an appliance's C23)
 * opens this pop-up instead of nothing (or the appliance):
 * - a preview of the document: the file itself when it was added with Add Document (an image or a PDF, kept in this
 *   browser: prototype/docFiles.ts), else a drawn page for the sample documents (a receipt's lines and total, a manual's
 *   contents, a warranty's cover …); clicking it, or Read, opens the reader (page by page, zoom)
 * - its details: type, what it's for, date, from, amount, pages, file and who it's shared with
 * - Read, Download, Share and Ask Agent; Share picks household members, pros or an email and copies a view-only link
 *   (prototype: nothing is sent; who it was shared with is kept for the session)
 * Not a screen. First pass: more (edit, re-link, remove, versions) comes when Documents is worked through.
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
};

type Kept = { url: string; type: string; name: string };

const SHARES_KEY = 'hc-doc-shares';
const loadShares = (): Record<string, string[]> => loadJson<Record<string, string[]>>('session', SHARES_KEY, {});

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
  const source = /from email/i.test(d.meta) ? 'Imported from email' : /added today/i.test(d.meta) ? 'Added by you today' : undefined;
  const from = parts.find((p) => p !== amount && p !== date && p !== size && !/pages?$|from email|added|^ends/i.test(p) && !/\b(19|20)\d{2}\b/.test(p));
  const ends = parts.find((p) => /^ends/i.test(p));
  return { amount, date, pages, size, source, from, ends };
}

const pageCount = (d: DocView) => {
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
function DocPage({ doc, page, large }: { doc: DocView; page: number; large?: boolean }) {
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
function FilePreview({ file, large }: { file: Kept; large?: boolean }) {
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
function ShareDialog({ doc, onShare, onClose }: { doc: DocView; onShare: (names: string[]) => void; onClose: () => void }) {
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
      title="Share Document"
      description={doc.title}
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
            label="Email"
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
          <p className="hc-small hc-muted">Anyone with the link can view this document for 7 days. They can’t change it.</p>
        </Section>
      </div>
    </FormDialog>
  );
}

export function DocumentDialog({ doc, onClose, onOpenAppliance }: { doc: DocView; onClose: () => void; onOpenAppliance?: () => void }) {
  const flow = useFlow();
  const [file, setFile] = useState<Kept | null>(null);
  const [layer, setLayer] = useState<'read' | 'share' | null>(null);
  const [shared, setShared] = useState<string[]>(() => loadShares()[doc.id] ?? []);
  const [note, setNote] = useState<string>();
  useEffect(() => {
    let live = true;
    let url: string | undefined;
    void loadDocFile(doc.id).then((f) => {
      url = f?.url;
      if (live) setFile(f);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id]);

  const p = parse(doc);
  const download = () => {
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
    const next = [...new Set([...shared, ...names])];
    saveJson('session', SHARES_KEY, { ...loadShares(), [doc.id]: next });
    setShared(next);
    setLayer(null);
    setNote(`Shared with ${names.join(', ')}. They get a view-only link.`);
  };

  const details: [string, ReactNode][] = [
    ['Type', doc.tag],
    ['For', doc.for],
    ...(p.date ? ([['Date', p.date]] as [string, ReactNode][]) : []),
    ...(p.from ? ([['From', p.from]] as [string, ReactNode][]) : []),
    ...(p.amount ? ([['Amount', p.amount]] as [string, ReactNode][]) : []),
    ...(p.ends ? ([['Coverage', p.ends[0].toUpperCase() + p.ends.slice(1)]] as [string, ReactNode][]) : []),
    ['Pages', file ? '1' : String(pageCount(doc))],
    ...(file || p.size ? ([['File', [file?.name, p.size].filter(Boolean).join(' · ')]] as [string, ReactNode][]) : []),
    ...(p.source ? ([['Added', p.source]] as [string, ReactNode][]) : []),
    ['Shared With', shared.length ? shared.join(', ') : <span className="hc-muted">Only you</span>],
  ];

  // Read and Share take the pop-up's place, and closing them comes back to it (as the warranty pop-up's Edit does)
  if (layer === 'read') return <Reader doc={doc} file={file} onClose={() => setLayer(null)} />;
  if (layer === 'share') return <ShareDialog doc={doc} onShare={share} onClose={() => setLayer(null)} />;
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
        extraAction={onOpenAppliance ? { label: 'Open Appliance', variant: 'secondary', onClick: onOpenAppliance } : undefined}
        onSave={onClose}
        onCancel={onClose}
      >
        <div className="hc-doc-dialog">
          <button type="button" className="hc-doc-preview" onClick={() => setLayer('read')} aria-label={`Read ${doc.title}`}>
            {file ? <FilePreview file={file} /> : <DocPage doc={doc} page={1} />}
            <span className="hc-doc-preview__hint hc-small-semibold">
              <Icon name="visibility" size={16} /> Read
            </span>
          </button>
          <div className="hc-doc-side">
            <div className="hc-doc-actions">
              <Button size="small" leadingIcon="visibility" onClick={() => setLayer('read')}>
                Read
              </Button>
              <Button variant="secondary" size="small" leadingIcon="orders" onClick={download}>
                Download
              </Button>
              <Button variant="secondary" size="small" leadingIcon="users" onClick={() => setLayer('share')}>
                Share
              </Button>
              <Button variant="secondary" size="small" leadingIcon="agent" onClick={() => flow.go('C09')}>
                Ask Agent
              </Button>
            </div>
            {note && (
              <p className="hc-small hc-doc-note" role="status">
                {note}
              </p>
            )}
            <div className="hc-warranty-form">
              <Section id="hc-doc-details" title="Details">
                <dl className="hc-warranty-details">
                  {details.map(([k, v]) => (
                    <div key={k} className={`hc-warranty-details__row${k === 'Shared With' || k === 'File' ? ' hc-warranty-details__row--wide' : ''}`}>
                      <dt className="hc-small hc-muted">{k}</dt>
                      <dd className="hc-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Section>
            </div>
          </div>
        </div>
      </FormDialog>
    </>
  );
}
