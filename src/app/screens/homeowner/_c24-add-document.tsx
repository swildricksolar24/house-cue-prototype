import { useRef, useState } from 'react';
import { useNewUser } from '../../prototype/newUser';
import { LinkPicker } from './_link-picker';
import { addLinkedDoc, linkGroups, linkedLabel, type LinkGroup, type LinkedDoc, type LinkTarget } from './_linked-docs';
import { AttachmentsEditor, linkName } from './_task-attachments';
import type { TaskAttachment } from './_tasks';
import type { DocChange } from './_doc-edits';
import { FormDialog } from '../../shells/EditDialog';
import './C24-document-vault.css';
import { saveDocFile } from '../../prototype/docFiles';

/**
 * Review change: "Add a document" dialog for C24 Documents (Upload, the side drop zone and "Add a document" used to
 * jump to the next onboarding step, C46). Review change: the document is a file or a web link, through the same File or
 * Link field as a task's attachments (Add File or Add Link, or drop a file on it; then Replace and Remove), then Name
 * (from the file's name), Type (guessed from it) and Link To. The file is kept in this browser (prototype/docFiles.ts).
 * Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 */

export const DOC_TYPES = ['Receipt', 'Warranty', 'Manual', 'Invoice', 'Inspection', 'Permit', 'Insurance', 'Other'];
// Review change: Link To was one drop-down (Whole home, a system or a device); it's now a multi-select of the property's
// rooms, appliances and jobs (_link-picker.tsx), and the document is kept with its links (_linked-docs.ts). Type's
// Other asks what it is (FormDialog's Other field), and that's saved as the type.

export type NewDocument = { title: string; type: string; linked: string; links: LinkTarget[]; fileName: string; size: string; saved: LinkedDoc };

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** "dishwasher-receipt_2026.pdf" → "Dishwasher receipt 2026" */
const nameFromFile = (file: string) => {
  const base = file.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
};

/** Guess the type from words in the file name */
const typeFromFile = (file: string) => {
  const f = file.toLowerCase();
  return DOC_TYPES.find((t) => t !== 'Other' && f.includes(t.toLowerCase())) ?? '';
};

const MAX_BYTES = 25 * 1024 * 1024;

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx,.txt';

/**
 * Review change: the document's file or link, one at a time (AttachmentsEditor single): keeps the picked File objects
 * (to store the file), turns away a file over 25 MB, and says when nothing's been added
 */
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

export function AddDocumentDialog({
  initialFile,
  links: startLinks = [],
  onAdd,
  onCancel,
}: {
  /** A file already dropped on the page's drop zone */
  initialFile?: File | null;
  /** Review change: Link To filled in (a room's page links its documents to that room, an item's page to that item) */
  links?: LinkTarget[];
  onAdd: (doc: NewDocument) => void;
  onCancel: () => void;
}) {
  const fresh = useNewUser() === 'homeowner';
  const [groups] = useState(() => linkGroups(fresh));
  const [links, setLinks] = useState<LinkTarget[]>(startLinks);
  const doc = useFileOrLink(
    initialFile ? [{ id: 'att-dropped', kind: 'file', name: initialFile.name, size: initialFile.size }] : [],
    initialFile ? [['att-dropped', initialFile]] : [],
  );
  const it = doc.item;
  return (
    <FormDialog
      // Re-fill Name and Type when a different file or link is added
      key={it?.id ?? 'none'}
      title="Add Document"
      description="Receipts, warranties, manuals and more: a file, or a web link. Link it to rooms, appliances or projects so it’s easy to find later."
      fields={[
        { key: 'title', label: 'Name', field: { kind: 'text', placeholder: 'e.g. Dishwasher receipt' } },
        { key: 'type', label: 'Type', field: { kind: 'select', options: DOC_TYPES } },
      ]}
      values={{ title: it ? (it.kind === 'link' ? '' : nameFromFile(it.name)) : '', type: it ? typeFromFile(it.kind === 'link' ? (it.url ?? '') : it.name) : '' }}
      after={<LinkPicker groups={groups} value={links} onChange={setLinks} />}
      submitLabel="Add Document"
      beforeSave={doc.check}
      onSave={(v) => {
        if (!it) return;
        const file = doc.fileOf(it);
        const link = it.kind === 'link' ? it.url : undefined;
        const size = link ? 'Web link' : file ? sizeLabel(file.size) : '';
        const saved = addLinkedDoc(fresh, { title: v.title, type: v.type, size, links, ...(link ? { url: link } : {}) });
        // Review change: the file itself is kept too, for the document pop-up (_document-dialog.tsx)
        if (file) void saveDocFile(saved.id, file);
        onAdd({ title: v.title, type: v.type, linked: linkedLabel(links), links, fileName: link ?? it.name, size, saved });
      }}
      onCancel={onCancel}
    >
      {doc.field}
    </FormDialog>
  );
}

/** A sample document's links, from what it's for ("Water Heater", a room's name; Whole Home: none) */
const linksFor = (groups: LinkGroup[], forLabel: string): LinkTarget[] =>
  forLabel
    .split(',')
    .map((l) => l.trim().toLowerCase())
    .flatMap((l) => groups.flatMap((g) => g.options).filter((o) => o.kind !== 'job' && o.label.toLowerCase() === l).slice(0, 1))
    .map(({ kind, id, label, itemId, room }) => ({ kind, id, label, itemId, room }));

/**
 * Review change: Edit Document, from the edit icon beside Details in the document pop-up (_document-dialog.tsx): laid
 * out like Add Document and filled in: the file or link (Replace, Remove, Add File, Add Link, or drop a file), Name, Type
 * and Link To, for every document (a sample document given other links becomes one of yours, _doc-edits.ts). Save
 * Changes keeps them for every page that lists it.
 */
export function EditDocumentDialog({
  title,
  type,
  current,
  links: startLinks,
  forLabel,
  onSave,
  onCancel,
}: {
  title: string;
  type: string;
  /** The file or link it has now (a sample's file stands in as "<name>.pdf") */
  current: { kind: 'file'; name: string; meta: string } | { kind: 'link'; url: string };
  /** Its links, for a document you added; null for a sample document (worked out from forLabel) */
  links: LinkTarget[] | null;
  forLabel: string;
  onSave: (change: DocChange) => void;
  onCancel: () => void;
}) {
  const fresh = useNewUser() === 'homeowner';
  const [groups] = useState(() => linkGroups(fresh));
  const [initialLinks] = useState(() => startLinks ?? linksFor(groups, forLabel));
  const [links, setLinks] = useState<LinkTarget[]>(initialLinks);
  const doc = useFileOrLink([
    current.kind === 'link'
      ? { id: 'current', kind: 'link', name: linkName(current.url), url: current.url }
      : { id: 'current', kind: 'file', name: current.name, sizeText: current.meta },
  ]);
  const types = DOC_TYPES.includes(type) ? DOC_TYPES : [type, ...DOC_TYPES];
  const keys = (l: LinkTarget[]) => l.map((x) => `${x.kind}:${x.id}`).sort().join('|');
  return (
    <FormDialog
      title="Edit Document"
      description="Change its name, type, file or link, and what it’s linked to."
      fields={[
        { key: 'title', label: 'Name', field: { kind: 'text', placeholder: 'e.g. Dishwasher receipt' } },
        { key: 'type', label: 'Type', field: { kind: 'select', options: types } },
      ]}
      values={{ title, type }}
      after={<LinkPicker groups={groups} value={links} onChange={setLinks} />}
      submitLabel="Save Changes"
      beforeSave={doc.check}
      onSave={(v) => {
        const it = doc.item;
        if (!it) return;
        const file = it.id !== 'current' && it.kind !== 'link' ? doc.fileOf(it) : undefined;
        const url = it.kind === 'link' ? (current.kind === 'link' && it.url === current.url ? undefined : it.url) : current.kind === 'link' ? null : undefined;
        onSave({
          title: v.title.trim() || title,
          tag: v.type || type,
          // a sample document keeps its place unless its links change
          ...(startLinks || keys(links) !== keys(initialLinks) ? { links } : {}),
          ...(file ? { file } : {}),
          ...(url !== undefined ? { url } : {}),
        });
      }}
      onCancel={onCancel}
    >
      {doc.field}
    </FormDialog>
  );
}
