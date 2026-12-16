import { useState } from 'react';
import { Upload } from '../../../components/Upload/Upload';
import { useNewUser } from '../../prototype/newUser';
import { LinkPicker } from './_link-picker';
import { addLinkedDoc, linkGroups, linkedLabel, type LinkedDoc, type LinkTarget } from './_linked-docs';
import { FormDialog } from '../../shells/EditDialog';
import './C24-document-vault.css';
import { saveDocFile } from '../../prototype/docFiles';

/**
 * Review change: "Add a document" dialog for C24 Documents (Upload, the side drop zone and "Add a document" used to
 * jump to the next onboarding step, C46). A file (drop zone / browse, then shown with its size and "Replace file"), Name (from
 * the file name), Type (guessed from the file name) and Linked to (optional: whole home, a system or a known device). The prototype keeps only
 * the file's name and size; nothing is uploaded.
 * Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 */

const DOC_TYPES = ['Receipt', 'Warranty', 'Manual', 'Invoice', 'Inspection', 'Permit', 'Insurance', 'Other'];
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
  const [file, setFile] = useState<File | null>(initialFile ?? null);
  const [fileError, setFileError] = useState<string>();

  const pick = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setFileError(`${f.name} is ${sizeLabel(f.size)}. Choose a file up to 25 MB.`);
      return;
    }
    setFile(f);
    setFileError(undefined);
  };

  return (
    <FormDialog
      // Re-fill Name and Type when a different file is chosen
      key={file ? `${file.name}-${file.size}` : 'none'}
      title="Add Document"
      description="Receipts, warranties, manuals and more. Link it to rooms, appliances or projects so it’s easy to find later."
      fields={[
        { key: 'title', label: 'Name', field: { kind: 'text', placeholder: 'e.g. Dishwasher receipt' } },
        { key: 'type', label: 'Type', field: { kind: 'select', options: DOC_TYPES } },
      ]}
      values={{ title: file ? nameFromFile(file.name) : '', type: file ? typeFromFile(file.name) : '' }}
      after={<LinkPicker groups={groups} value={links} onChange={setLinks} />}
      submitLabel="Add Document"
      beforeSave={() => {
        if (file) return true;
        setFileError('Choose a file to add.');
        return false;
      }}
      onSave={(v) => {
        if (!file) return;
        const size = sizeLabel(file.size);
        const saved = addLinkedDoc(fresh, { title: v.title, type: v.type, size, links });
        // Review change: the file itself is kept too, for the document pop-up (_document-dialog.tsx)
        void saveDocFile(saved.id, file);
        onAdd({ title: v.title, type: v.type, linked: linkedLabel(links), links, fileName: file.name, size, saved });
      }}
      onCancel={onCancel}
    >
      <div className="hc-c24-add__file">
        <Upload
          state={file ? 'done' : 'idle'}
          onFiles={pick}
          accept=".pdf,.jpg,.jpeg,.png,.heic"
          fileName={file?.name}
          meta={file ? `${sizeLabel(file.size)} · ready to add` : undefined}
        />
        {fileError && (
          <p className="hc-input__error" role="alert">
            {fileError}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
