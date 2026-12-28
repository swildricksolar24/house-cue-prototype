import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { usePrototype } from '../../prototype/PrototypeContext';
import { shrink } from './_photo-drop';
import type { TaskAttachment } from './_tasks';
import './_task-attachments.css';

/**
 * Review change: files, photos and web links on a task (Add Task, and the task page's Attachments card). Add as many
 * as you like: Add Files (or drop files on the field, on the web), or Add Link, which opens a box for the link. Each one
 * is listed with Replace (a file: pick another; a link: change it here) and Remove. A photo keeps a small preview; other
 * files keep their name and size (a prototype: nothing is uploaded).
 */

const newId = () => `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
export const sizeLabel = (bytes?: number) =>
  bytes == null ? '' : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toUpperCase() : 'File');

/** A link as typed, made whole (https:// added), or null when it isn't one */
export function readLink(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}
export const linkName = (href: string) => {
  const u = new URL(href);
  const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
  return `${u.hostname.replace(/^www\./, '')}${path}${u.search}`;
};

/** A picked file as an attachment: a photo with its preview (480px), a video playable for the visit, else the file's name and size */
export async function fromFile(file: File, id = newId()): Promise<TaskAttachment> {
  if (file.type.startsWith('image/')) {
    try {
      return { id, kind: 'image', name: file.name, size: file.size, url: await shrink(file, 480) };
    } catch {
      /* a photo the browser can't open (e.g. HEIC): kept as a file */
    }
  }
  // Review change: a video keeps a link to the picked file while the page is open (a task step's video)
  if (file.type.startsWith('video/')) return { id, kind: 'file', name: file.name, size: file.size, url: URL.createObjectURL(file) };
  return { id, kind: 'file', name: file.name, size: file.size };
}

export const metaOf = (a: TaskAttachment) =>
  a.kind === 'link' ? 'Web link' : a.sizeText ?? [a.kind === 'image' ? 'Photo' : extOf(a.name), sizeLabel(a.size)].filter(Boolean).join(' · ');

/** One attachment's picture: the photo's preview, else a document or link icon */
export function AttachmentThumb({ a }: { a: TaskAttachment }) {
  return a.kind === 'image' && a.url ? (
    <img className="hc-attach__thumb" src={a.url} alt="" />
  ) : (
    <span className="hc-attach__thumb hc-attach__thumb--icon" aria-hidden>
      <Icon name={a.kind === 'link' ? 'link' : 'document'} size={20} />
    </span>
  );
}

export function AttachmentsEditor({
  value,
  onChange,
  label = 'Attachments',
  link: linkWords = 'Add Link',
  top,
  lead,
  extra,
  single = false,
  accept,
  onFiles,
}: {
  value: TaskAttachment[];
  onChange: (v: TaskAttachment[]) => void;
  label?: string | null;
  /** Add Link's words, when a form links to things on HouseCue too */
  link?: string;
  /** Something above the add buttons (Add Task's notes, once opened) */
  top?: ReactNode;
  /** A button before Add Files (Add Task's Add Notes) */
  lead?: ReactNode;
  /** A button after Add Link (agent feedback's From HouseCue) */
  extra?: ReactNode;
  /**
   * Review change: one file or one link (a document): Add File and Add Link while it's empty; then Replace and Remove,
   * and a file dropped on the field takes its place
   */
  single?: boolean;
  /** Review change: the file types the picker offers */
  accept?: string;
  /** Review change: the files themselves, as they're added or replaced, by attachment id (to keep them, e.g. a document's) */
  onFiles?: (picked: { id: string; file: File }[]) => void;
}) {
  const mobile = usePrototype().device === 'mobile';
  const [link, setLink] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [dragDepth, setDragDepth] = useState(0);
  const [linkError, setLinkError] = useState('');
  const [editing, setEditing] = useState<{ id: string; text: string; error: string } | null>(null);
  const browse = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);

  const addFiles = async (files: File[]) => {
    const picked = single ? files.slice(0, 1) : files;
    const added = await Promise.all(picked.map((f) => fromFile(f)));
    onFiles?.(added.map((a, i) => ({ id: a.id, file: picked[i] })));
    onChange(single ? added : [...value, ...added]);
  };
  const addLink = () => {
    const href = readLink(link);
    if (!href) return setLinkError('Enter a web address, like example.com/manual.');
    const added: TaskAttachment = { id: newId(), kind: 'link', name: linkName(href), url: href };
    onChange(single ? [added] : [...value, added]);
    closeLink();
  };
  const replaceFile = async (file?: File) => {
    const id = replacing.current;
    replacing.current = null;
    if (!file || !id) return;
    const next = await fromFile(file, id);
    onFiles?.([{ id, file }]);
    onChange(value.map((a) => (a.id === id ? next : a)));
  };
  const saveLink = () => {
    if (!editing) return;
    const href = readLink(editing.text);
    if (!href) return setEditing({ ...editing, error: 'Enter a web address, like example.com/manual.' });
    onChange(value.map((a) => (a.id === editing.id ? { ...a, name: linkName(href), url: href } : a)));
    setEditing(null);
  };

  const closeLink = () => (setLinkOpen(false), setLink(''), setLinkError(''));
  // Files dropped anywhere on the field are attached too (web; a phone has nothing to drag)
  const drop = mobile
    ? {}
    : {
        onDragEnter: (e: DragEvent) => (e.preventDefault(), setDragDepth((d) => d + 1)),
        onDragOver: (e: DragEvent) => e.preventDefault(),
        onDragLeave: () => setDragDepth((d) => Math.max(0, d - 1)),
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          setDragDepth(0);
          if (e.dataTransfer.files.length) addFiles(Array.from(e.dataTransfer.files));
        },
      };

  return (
    <div className={['hc-attach', dragDepth > 0 && 'hc-attach--dragging'].filter(Boolean).join(' ')} {...drop}>
      {label && <span className="hc-input__label">{label}</span>}
      {/* Review change (smaller): two buttons, Add Files and Add Link, in place of a drop box and an open link field */}
      <input ref={browse} type="file" multiple={!single} accept={accept} hidden onChange={(e) => (addFiles(Array.from(e.target.files ?? [])), (e.target.value = ''))} />
      {top}
      {(!single || value.length === 0) && (
        <div className="hc-attach__adds">
          {lead}
          <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => browse.current?.click()}>
            {single ? 'Add File' : 'Add Files'}
          </Button>
          <Button variant="secondary" size="small" leadingIcon="link" onClick={() => setLinkOpen(true)} disabled={linkOpen}>
            {linkWords}
          </Button>
          {extra}
          {!mobile && <span className="hc-small hc-muted">{dragDepth > 0 ? 'Drop to attach' : single ? 'or drop a file here' : 'or drop files here'}</span>}
        </div>
      )}
      {single && value.length > 0 && dragDepth > 0 && <span className="hc-small hc-muted">Drop to replace</span>}
      {linkOpen && (
        <div className="hc-attach__link">
          <Input
            label="Web link" required
            hideLabel
            placeholder="Paste a web link"
            value={link}
            error={linkError || undefined}
            autoFocus
            onChange={(e) => (setLink(e.target.value), setLinkError(''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addLink();
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                closeLink();
              }
            }}
          />
          <div className="hc-attach__actions">
            <Button variant="secondary" size="small" onClick={addLink} disabled={!link.trim()}>
              Add
            </Button>
            <Button variant="tertiary" size="small" onClick={closeLink}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      <input ref={replaceInput} type="file" accept={accept} hidden onChange={(e) => (replaceFile(e.target.files?.[0]), (e.target.value = ''))} />
      {value.length > 0 && (
        <ul className="hc-attach__list" aria-label={`${value.length} attached`}>
          {value.map((a) =>
            editing?.id === a.id ? (
              <li key={a.id} className="hc-attach__item hc-attach__item--editing">
                <AttachmentThumb a={a} />
                <Input
                  label="Web link"
                  hideLabel
                  value={editing.text}
                  error={editing.error || undefined}
                  autoFocus
                  onChange={(e) => setEditing({ ...editing, text: e.target.value, error: '' })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      saveLink();
                    } else if (e.key === 'Escape') {
                      e.stopPropagation();
                      setEditing(null);
                    }
                  }}
                />
                <div className="hc-attach__actions">
                  <Button variant="secondary" size="small" onClick={saveLink}>
                    Save
                  </Button>
                  <Button variant="tertiary" size="small" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </div>
              </li>
            ) : (
              <li key={a.id} className="hc-attach__item">
                <AttachmentThumb a={a} />
                <span className="hc-attach__text">
                  {a.kind === 'link' && a.url ? (
                    <a className="hc-small-semibold hc-attach__name" href={a.url} target="_blank" rel="noopener noreferrer" title={a.url}>
                      {a.name}
                    </a>
                  ) : (
                    <span className="hc-small-semibold hc-attach__name" title={a.name}>
                      {a.name}
                    </span>
                  )}
                  {/* Replace and Remove under the name, so the name keeps the row's width */}
                  <span className="hc-small hc-attach__meta">
                    <span className="hc-muted">{metaOf(a)}</span>
                    <button
                      type="button"
                      className="hc-attach__act"
                      aria-label={`Replace ${a.name}`}
                      onClick={() => {
                        if (a.kind === 'link') return setEditing({ id: a.id, text: a.url ?? '', error: '' });
                        replacing.current = a.id;
                        replaceInput.current?.click();
                      }}
                    >
                      Replace
                    </button>
                    <button type="button" className="hc-attach__act" aria-label={`Remove ${a.name}`} onClick={() => onChange(value.filter((x) => x.id !== a.id))}>
                      Remove
                    </button>
                  </span>
                </span>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

/** For FormDialog: the list as its JSON form value, and back */
export const attachmentsValue = (list: TaskAttachment[]) => JSON.stringify(list);
export function readAttachments(v: string | undefined): TaskAttachment[] {
  try {
    const list = JSON.parse(v || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * Review change (design pass): Add Task's notes and attachments as one field, closed to a row of small buttons, Add
 * Notes · Add Files · Add Link; Add Notes opens the notes box (focused), Add Files and Add Link work as in
 * AttachmentsEditor. The value is JSON { notes, attachments } (readExtras).
 */
export function NotesAndAttachments({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const v = readExtras(value);
  const [notesOpen, setNotesOpen] = useState(!!v.notes);
  const box = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<ReturnType<typeof readExtras>>) => onChange(JSON.stringify({ ...v, ...patch }));
  const openNotes = () => {
    setNotesOpen(true);
    setTimeout(() => box.current?.querySelector('textarea')?.focus());
  };
  return (
    <div ref={box}>
      <AttachmentsEditor
        label={null}
        value={v.attachments}
        onChange={(attachments) => set({ attachments })}
        top={notesOpen && <Input label="Notes" type="multiline" rows={3} placeholder="Anything to remember: sizes, part numbers, who to call" value={v.notes} onValueChange={(notes) => set({ notes })} />}
        lead={
          !notesOpen && (
            <Button variant="secondary" size="small" leadingIcon="plus" onClick={openNotes}>
              Add Notes
            </Button>
          )
        }
      />
    </div>
  );
}
export function readExtras(v: string | undefined): { notes: string; attachments: TaskAttachment[] } {
  try {
    const x = JSON.parse(v || '{}');
    return { notes: typeof x.notes === 'string' ? x.notes : '', attachments: Array.isArray(x.attachments) ? x.attachments : [] };
  } catch {
    return { notes: '', attachments: [] };
  }
}
