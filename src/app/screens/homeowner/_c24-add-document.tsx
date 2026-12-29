import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { saveDocFile } from '../../prototype/docFiles';
import { useNewUser } from '../../prototype/newUser';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import type { DocChange } from './_doc-edits';
import { addHomeDoc, DEMO_FILE, DOC_TYPES, itemIn, PERMIT_STATUSES, placeLinks, readFile, useHomeProjects, type Facts, type HomeDoc } from './_documents';
import { homeItemsFor } from './_items';
import { LinkPicker } from './_link-picker';
import { linkGroups, linkKey, type LinkGroup, type LinkTarget } from './_linked-docs';
import { AttachmentsEditor, linkName } from './_task-attachments';
import type { TaskAttachment } from './_tasks';
import './C24-document-vault.css';

/**
 * Review change: Add Document and Edit Document, one form: a file or a web link (Add File or Add Link, or drop a file on
 * it; then Replace and Remove), then what it is, what it's linked to and what it says. Review change (Documents is one
 * list): your agent reads the file and fills in what it finds, each marked "Read from the file"; you check it once,
 * here. The file is kept in this browser (prototype/docFiles.ts). Not a screen.
 */

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx,.txt';

/** One file or link at a time: keeps the picked File, turns away one over 25 MB, and says when nothing's been added */
function useFileOrLink(start: TaskAttachment[], startFiles: [string, File][] = []) {
  const [value, setValue] = useState<TaskAttachment[]>(start);
  const files = useRef(new Map<string, File>(startFiles));
  const [error, setError] = useState<string>();
  const field = (
    <div className="hc-c24-add__file">
      <AttachmentsEditor
        single
        label="File or Link"
        accept={ACCEPT}
        value={value}
        onFiles={(picked) => picked.forEach(({ id, file }) => files.current.set(id, file))}
        onChange={(next) => {
          const big = next.map((a) => files.current.get(a.id)).find((f) => f && f.size > MAX_BYTES);
          if (big) return setError(`${big.name} is ${sizeLabel(big.size)}. Choose a file up to 25 MB.`);
          setValue(next);
          setError(undefined);
        }}
      />
      {error && (
        <p className="hc-input__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
  const check = () => {
    if (value.length) return true;
    setError('Add a file or a web link.');
    return false;
  };
  return { item: value[0] as TaskAttachment | undefined, fileOf: (a?: TaskAttachment) => (a ? files.current.get(a.id) : undefined), field, check };
}

/* ---------------- What it says ---------------- */

const MONEY = ['Receipt', 'Invoice', 'Insurance', 'Quote', 'Change Order'];
const ENDS = ['Warranty', 'Insurance'];
const NUMBERED = ['Insurance', 'Warranty', 'Permit', 'Invoice'];
const COUNTS = { '': 'Not Sure Yet', Improvement: 'An Improvement', Repair: 'A Repair or Upkeep' } as const;
type Values = Record<string, string>;
const is = (types: string[]) => (v: Values) => types.includes(v.type);

/** `read`: what your agent found in the file, marked as such */
function detailFields(types: string[], links: FormDialogField, read: string[] = []): FormDialogField[] {
  const mark = (key: string) => (read.includes(key) ? { helper: 'Read from the file' } : {});
  return [
    { key: 'title', label: 'Name', section: 'what', field: { kind: 'text', placeholder: 'e.g. Dishwasher receipt' }, ...mark('title') },
    { key: 'type', label: 'Type', section: 'what', field: { kind: 'select', options: types }, ...mark('type') },
    links,
    { key: 'from', label: 'From', section: 'says', optional: true, field: { kind: 'text', placeholder: 'Who it’s from' }, ...mark('from') },
    { key: 'date', label: 'Date', section: 'says', optional: true, field: { kind: 'date' }, ...mark('date') },
    { key: 'amount', label: 'Amount', section: 'says', optional: true, showIf: is(MONEY), field: { kind: 'text', placeholder: '$0' }, validate: (v) => (Number(v.replace(/[$,]/g, '')) >= 0 ? undefined : 'Enter an amount, like $1,240.'), ...mark('amount') },
    { key: 'ends', label: 'Ends', section: 'says', optional: true, showIf: is(ENDS), field: { kind: 'date' }, ...mark('ends') },
    { key: 'number', label: 'Number', section: 'says', optional: true, showIf: is(NUMBERED), field: { kind: 'text', placeholder: 'Policy, permit or invoice number' }, ...mark('number') },
    { key: 'status', label: 'Permit Status', section: 'says', optional: true, showIf: is(['Permit']), field: { kind: 'select', options: PERMIT_STATUSES } },
    { key: 'counts', label: 'For Tax Time, It’s', section: 'says', optional: true, showIf: is(['Receipt', 'Invoice']), field: { kind: 'select', options: Object.values(COUNTS) } },
  ];
}
/** A month or a year fills the date picker as its first day, and stays a month unless you change it */
const fullDay = (d = '') => (d.length === 4 ? `${d}-01-01` : d.length === 7 ? `${d}-01` : d);
const valuesOf = (title: string, type: string, f: Facts): Values => ({
  title,
  type,
  from: f.from ?? '',
  date: fullDay(f.date),
  amount: f.amount ? `$${f.amount.toLocaleString('en-US')}` : '',
  ends: fullDay(f.ends),
  number: f.number ?? '',
  status: f.status ?? '',
  counts: COUNTS[f.counts ?? ''],
});
function factsOf(v: Values, was: Facts) {
  const day = (now: string, before?: string) => (now && now === fullDay(before) ? before! : now || null);
  const amount = Number((v.amount ?? '').replace(/[$,]/g, ''));
  return {
    from: v.from || null,
    date: day(v.date, was.date),
    amount: amount > 0 ? amount : null,
    ends: day(v.ends, was.ends),
    number: v.number || null,
    status: v.status || null,
    counts: v.counts === COUNTS.Improvement ? ('Improvement' as const) : v.counts === COUNTS.Repair ? ('Repair' as const) : null,
  };
}
const clean = (f: ReturnType<typeof factsOf>) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null)) as Facts;

const SECTIONS = [
  { id: 'what', title: 'What It Is' },
  { id: 'says', title: 'What It Says' },
];

/** Rooms, appliances, and the projects as they're listed on Projects */
function useLinkChoices(fresh: boolean) {
  const projects = useHomeProjects();
  const items = homeItemsFor(fresh);
  const [groups] = useState<LinkGroup[]>(() => [
    ...linkGroups(fresh).filter((g) => g.group !== 'Projects'),
    { group: 'Projects', options: projects.map((p) => ({ kind: 'job', id: p.id, label: p.title, sub: [p.ref, p.pro?.name].filter(Boolean).join(' · '), itemId: itemIn(p.title, items)?.id })) },
  ]);
  return { groups, items, projects };
}
const linksField = (groups: LinkGroup[], links: LinkTarget[], setLinks: (l: LinkTarget[]) => void): FormDialogField => ({
  key: 'links',
  label: 'Link To',
  section: 'what',
  optional: true,
  field: { kind: 'custom', render: () => <LinkPicker groups={groups} value={links} onChange={setLinks} /> },
});

export type DocStart = { title?: string; type?: string; facts?: Facts; links?: LinkTarget[] };

export function AddDocumentDialog({
  heading = 'Add Document',
  initialFile,
  start,
  onEmail,
  onAdd,
  onCancel,
}: {
  /** Bring them in from email instead (the phone, where the list has no room for the button) */
  onEmail?: () => void;
  /** "Add Permit" */
  heading?: string;
  /** A file already dropped on the page */
  initialFile?: File | null;
  /** Filled in before there's a file: a missing receipt's name, the room it's added from */
  start?: DocStart;
  /** Its id and name, once it's kept */
  onAdd: (id: string, title: string) => void;
  onCancel: () => void;
}) {
  const fresh = useNewUser() === 'homeowner';
  const { groups, items, projects } = useLinkChoices(fresh);
  const [links, setLinks] = useState<LinkTarget[]>(start?.links ?? []);
  const doc = useFileOrLink(initialFile ? [{ id: 'att-dropped', kind: 'file', name: initialFile.name, size: initialFile.size }] : [], initialFile ? [['att-dropped', initialFile]] : []);
  const it = doc.item;
  const read = it && it.kind !== 'link' ? readFile(it.name, items, projects) : undefined;
  // What it's for, when the file says and you haven't
  const readLinks = read?.links;
  useEffect(() => {
    if (readLinks?.length && !links.length) setLinks(readLinks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it?.id]);
  const facts: Facts = { ...start?.facts, ...read?.facts };
  const found = read ? ['title', ...(read.type ? ['type'] : []), ...Object.keys(read.facts)].filter((k) => !(k === 'title' && start?.title) && !(k === 'type' && start?.type)) : [];
  const more = found.filter((k) => k !== 'title').length;
  return (
    <FormDialog
      // Filled in again when a different file or link is added
      key={it?.id ?? 'none'}
      title={heading}
      description={it ? undefined : 'A file, a photo or a web link. Your agent reads a file and fills in what it finds.'}
      width="wide"
      sections={SECTIONS}
      fields={detailFields(DOC_TYPES, linksField(groups, links, setLinks), found)}
      values={valuesOf(start?.title ?? read?.title ?? '', start?.type ?? read?.type ?? '', facts)}
      submitLabel={heading}
      beforeSave={doc.check}
      onSave={(v) => {
        if (!it) return;
        const file = doc.fileOf(it);
        const url = it.kind === 'link' ? it.url : undefined;
        const id = addHomeDoc(fresh, { title: v.title, type: v.type, size: url ? 'Web link' : file ? sizeLabel(file.size) : '', url, links, facts: { ...start?.facts, ...clean(factsOf(v, facts)) } });
        // The file itself is kept too, to read and download (the helper menu's sample isn't a real one)
        if (file && file.name !== DEMO_FILE) void saveDocFile(id, file);
        onAdd(id, v.title);
      }}
      onCancel={onCancel}
    >
      {doc.field}
      {onEmail && !it && (
        <Button variant="secondary" size="small" leadingIcon="email" className="hc-doc-email" onClick={onEmail}>
          Import from Email
        </Button>
      )}
      {read && (
        <p className="hc-medium hc-doc-read" role="status">
          <Icon name="agent" size={20} />
          <span>{more ? 'Your agent read the file and filled this in. Check it once before you add it.' : 'Your agent could only read the name. Add what you know.'}</span>
        </p>
      )}
    </FormDialog>
  );
}

/** Edit Document: the same form, filled in. Save Changes keeps it for every page that lists it */
export function EditDocumentDialog({
  doc,
  current,
  onSave,
  onCancel,
}: {
  doc: HomeDoc;
  /** The file or link it has now (a sample's file stands in as "<name>.pdf") */
  current: { kind: 'file'; name: string; meta: string } | { kind: 'link'; url: string };
  onSave: (change: DocChange & { facts: ReturnType<typeof factsOf> }) => void;
  onCancel: () => void;
}) {
  const fresh = useNewUser() === 'homeowner';
  const { groups } = useLinkChoices(fresh);
  const [initial] = useState(() => placeLinks(doc.places));
  const [links, setLinks] = useState<LinkTarget[]>(initial);
  const own = useFileOrLink([
    current.kind === 'link' ? { id: 'current', kind: 'link', name: linkName(current.url), url: current.url } : { id: 'current', kind: 'file', name: current.name, sizeText: current.meta },
  ]);
  const types = DOC_TYPES.includes(doc.tag) ? DOC_TYPES : [doc.tag, ...DOC_TYPES];
  const keys = (l: LinkTarget[]) => l.map(linkKey).sort().join('|');
  return (
    <FormDialog
      title="Edit Document"
      width="wide"
      sections={SECTIONS}
      fields={detailFields(types, linksField(groups, links, setLinks))}
      values={valuesOf(doc.title, doc.tag, doc.facts)}
      submitLabel="Save Changes"
      beforeSave={own.check}
      onSave={(v) => {
        const it = own.item;
        if (!it) return;
        const file = it.id !== 'current' && it.kind !== 'link' ? own.fileOf(it) : undefined;
        const url = it.kind === 'link' ? (current.kind === 'link' && it.url === current.url ? undefined : it.url) : current.kind === 'link' ? null : undefined;
        onSave({
          title: v.title,
          tag: v.type,
          // It keeps its place unless its links change
          ...(keys(links) !== keys(initial) ? { links } : {}),
          ...(file ? { file } : {}),
          ...(url !== undefined ? { url } : {}),
          facts: factsOf(v, doc.facts),
        });
      }}
      onCancel={onCancel}
    >
      {own.field}
    </FormDialog>
  );
}
