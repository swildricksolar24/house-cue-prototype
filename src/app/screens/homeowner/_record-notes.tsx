import { useEffect, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { DataTable, TableAddButton } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Input/Input';
import { Switch } from '../../../components/Switch/Switch';
import type { ExplainerKey } from '../../explainers';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { FormDialog } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { useMyAccounts } from '../../shells/AccountSwitcher';
import { dayLabel, TODAY } from './_tasks';
import './C40-my-jobs.css';
import './_record-notes.css';

/**
 * Review change: Notes, the same everywhere: a room (the end of its Details tab), an appliance (the end of its Overview),
 * a task (its Overview), a project (its page) and a property (the end of its Details tab). Add Note adds one or several at once, each with a Pop-up checkbox. The
 * notes are a table (a list on the phone) with search, filter (Pop-up, By) and sort: the note, its Pop-up switch, when it
 * was last changed (date and time) and by whom, Edit and Delete. A note with Pop-up on shows in a pop-up each time that
 * page opens (Got It, or Stop Showing This turns its Pop-up off). Saved for the visit, per user (`hc-record-notes`).
 *
 * A task's or project's own note (written in Add Task, Edit Task or Edit Project) is the first row (`seed`): changing it
 * here changes it there. Not a screen.
 */
export type NoteTarget = { kind: 'room' | 'item' | 'task' | 'project' | 'property'; id: string; name: string };
/** added and modified: YYYY-MM-DDTHH:MM (or a day alone for an older note) */
export type RecordNote = { id: string; text: string; popUp: boolean; added: string; modified: string; by: string };
/** The record's own note, kept on the record (a task's notes, a project's) */
export type NoteSeed = { text: string; date?: string; onChange: (text: string) => void };
type SeedMeta = { popUp?: boolean; modified?: string; by?: string };

const signal = createSignal();
const key = (fresh: boolean) => `hc-record-notes${fresh ? '-new' : ''}`;
const seedKey = (fresh: boolean) => `hc-record-notes-own${fresh ? '-new' : ''}`;
const all = (fresh: boolean) => loadJson<Record<string, RecordNote[]>>('session', key(fresh), {});
const seeds = (fresh: boolean) => loadJson<Record<string, SeedMeta>>('session', seedKey(fresh), {});
const targetKey = (t: NoteTarget) => `${t.kind}:${t.id}`;
const save = (fresh: boolean, t: NoteTarget, list: RecordNote[]) => {
  saveJson('session', key(fresh), { ...all(fresh), [targetKey(t)]: list });
  signal.emit();
};
const saveSeed = (fresh: boolean, t: NoteTarget, meta: SeedMeta) => {
  saveJson('session', seedKey(fresh), { ...seeds(fresh), [targetKey(t)]: meta });
  signal.emit();
};
const SEED = 'own';

/** Now, on the prototype's day (Nov 18, 2026) at the real time of day */
const now = () => {
  const d = new Date();
  return `${TODAY}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** "Nov 18, 2026 · 3:42 PM" (the day alone for an older note) */
const timeLabel = (at: string) => {
  const time = at.split('T')[1];
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const whenLabel = (at: string) => [dayLabel(at.split('T')[0], true), timeLabel(at)].filter(Boolean).join(' · ');

export function useRecordNotes(t: NoteTarget, seed?: NoteSeed) {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const me = useMyAccounts().personName || 'You';
  // (a note saved before Last Modified had only its added and edited days)
  const stored = (all(fresh)[targetKey(t)] ?? []).map((n) => {
    const old = n as RecordNote & { edited?: string };
    return { ...n, added: n.added ?? TODAY, modified: n.modified ?? old.edited ?? n.added ?? TODAY, by: !n.by || n.by === 'You' ? me : n.by };
  });
  const meta = seeds(fresh)[targetKey(t)] ?? {};
  const own: RecordNote | null = seed?.text.trim()
    ? { id: SEED, text: seed.text.trim(), popUp: !!meta.popUp, added: seed.date ?? TODAY, modified: meta.modified ?? seed.date ?? TODAY, by: meta.by ?? me }
    : null;
  const notes = own ? [own, ...stored] : stored;
  return {
    notes,
    me,
    add: (list: { text: string; popUp: boolean }[]) => {
      const at = now();
      const made = list.map((n, i) => ({ id: `n-${Date.now().toString(36)}-${i}`, text: n.text, popUp: n.popUp, added: at, modified: at, by: me }));
      save(fresh, t, [...made, ...stored]);
    },
    update: (id: string, patch: Partial<Pick<RecordNote, 'text' | 'popUp'>>) => {
      const at = now();
      if (id === SEED && seed) {
        if (patch.text !== undefined && patch.text !== own?.text) seed.onChange(patch.text);
        return saveSeed(fresh, t, { popUp: patch.popUp ?? meta.popUp, modified: at, by: me });
      }
      save(fresh, t, stored.map((n) => (n.id === id ? { ...n, ...patch, modified: at, by: me } : n)));
    },
    /** Pop-up off for several at once (Stop Showing These) */
    stopPopUps: (ids: string[]) => {
      const at = now();
      if (ids.includes(SEED) && seed) saveSeed(fresh, t, { ...meta, popUp: false, modified: at, by: me });
      save(fresh, t, stored.map((n) => (ids.includes(n.id) ? { ...n, popUp: false, modified: at, by: me } : n)));
    },
    remove: (id: string) => {
      if (id === SEED && seed) {
        seed.onChange('');
        return saveSeed(fresh, t, {});
      }
      save(fresh, t, stored.filter((n) => n.id !== id));
    },
  };
}

const WHAT: Record<NoteTarget['kind'], string> = { room: 'room', item: 'appliance', task: 'task', project: 'project', property: 'property' };
const PLACEHOLDER: Record<NoteTarget['kind'], string> = {
  room: 'Walls are Swiss Coffee, eggshell (Behr)',
  item: 'Takes the 4-inch semi-rigid vent hose',
  task: 'Filter size is 16 × 25 × 1',
  project: 'Gate code is 4417; the dog stays inside',
  property: 'Water shutoff is by the front hose bib',
};
const popLabel = (t: NoteTarget) => `Pop-up: show it each time I open this ${WHAT[t.kind]}`;

/** The Notes card: search, filter, sort and Add Note on one line, then the notes as a table (a list on the phone) */
export function RecordNotes({ target, seed, explainer = 'record-notes', className }: { target: NoteTarget; seed?: NoteSeed; explainer?: ExplainerKey; className?: string }) {
  const mobile = usePrototype().device === 'mobile';
  const { notes, add, update, remove } = useRecordNotes(target, seed);
  const [editing, setEditing] = useState<RecordNote | 'new' | null>(null);
  const [deleting, setDeleting] = useState<RecordNote | null>(null);
  const titleId = `hc-notes-${target.kind}-${target.id}`;
  // Newest first until a column is sorted
  const rows = [...notes].sort((a, b) => b.modified.localeCompare(a.modified));
  // (on the phone the compact + the other lists use, so search, filter, sort and Add fit one line)
  const addButton = mobile ? (
    <TableAddButton label="Add Note" compact onClick={() => setEditing('new')} />
  ) : (
    <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setEditing('new')}>
      Add Note
    </Button>
  );
  const popSwitch = (n: RecordNote, label?: string) => (
    <Switch
      label={label}
      switchPosition={label ? 'end' : undefined}
      aria-label={label ? undefined : `Pop-up for “${n.text.slice(0, 40)}”`}
      checked={n.popUp}
      onCheckedChange={(on) => update(n.id, { popUp: on })}
    />
  );
  const rowActions = (n: RecordNote) => (
    <span className="hc-notes__actions">
      <Button variant="tertiary" size="small" icon="edit" aria-label="Edit note" title="Edit note" onClick={() => setEditing(n)} />
      <Button variant="tertiary" size="small" icon="delete" aria-label="Delete note" title="Delete note" onClick={() => setDeleting(n)} />
    </span>
  );
  const modifiedCell = (n: RecordNote) => (
    <span className="hc-notes__when">
      <span className="hc-notes__day">{dayLabel(n.modified.split('T')[0], true)}</span>
      <span className="hc-small hc-muted">{[timeLabel(n.modified), n.modified === n.added ? 'Added' : 'Edited'].filter(Boolean).join(' · ')}</span>
    </span>
  );

  return (
    <Card padding="large" gap={3} className={className ? `hc-notes ${className}` : 'hc-notes'} aria-labelledby={titleId}>
      <div className="hc-notes__head">
        <ExplainedTitle k={explainer}>
          <h2 id={titleId} className="hc-large-bold">
            Notes
          </h2>
        </ExplainedTitle>
        {notes.length === 0 && addButton}
      </div>
      {notes.length > 0 && (
      <DataTable<RecordNote>
        compactTools
        sortButton
        actions={addButton}
        id={`notes-${target.kind}`}
        label="notes"
        rows={rows}
        rowKey={(n) => n.id}
        layout={mobile ? 'list' : 'table'}
        wrapClassName="hc-c40-table-wrap"
        tableClassName="hc-c40-table hc-notes__table"
        renderList={(found) => (
          <ul className="hc-notes__list">
            {found.map((n) => (
              <li key={n.id} className="hc-notes__item">
                <p className="hc-medium hc-notes__text">{n.text}</p>
                <div className="hc-notes__meta">
                  <span className="hc-small hc-muted">
                    {n.modified === n.added ? 'Added' : 'Edited'} {whenLabel(n.modified)} · {n.by}
                  </span>
                  {rowActions(n)}
                </div>
                {popSwitch(n, 'Pop-up')}
              </li>
            ))}
          </ul>
        )}
        columns={[
          { key: 'note', label: 'Note', rowHeader: true, value: (n) => n.text, render: (n) => <span className="hc-notes__text">{n.text}</span> },
          { key: 'popup', label: 'Pop-up', value: (n) => (n.popUp ? 'On' : 'Off'), filter: true, className: 'hc-notes__col-popup', render: (n) => popSwitch(n) },
          { key: 'modified', label: 'Last Modified', value: (n) => n.modified, orderLabels: ['Oldest first', 'Newest first'], sortFirst: -1, className: 'hc-notes__col-when', render: modifiedCell },
          { key: 'by', label: 'By', value: (n) => n.by, filter: true, className: 'hc-notes__col-by', render: (n) => n.by },
          { key: 'actions', label: 'Actions', fixed: true, sortable: false, className: 'hc-notes__col-actions', render: rowActions },
        ]}
      />
      )}
      {notes.length === 0 && (
        <p className="hc-medium hc-muted">
          What to remember about this {WHAT[target.kind]}, like a paint color, a quirk or who to call. Tick Pop-up to see a note each time you open it.
        </p>
      )}
      {editing === 'new' && (
        <AddNotesDialog
          target={target}
          onCancel={() => setEditing(null)}
          onSave={(list) => {
            add(list);
            setEditing(null);
          }}
        />
      )}
      {editing && editing !== 'new' && (
        <EditNoteDialog
          target={target}
          note={editing}
          onCancel={() => setEditing(null)}
          onSave={(text, popUp) => {
            update(editing.id, { text, popUp });
            setEditing(null);
          }}
        />
      )}
      {deleting && (
        <FormDialog
          title="Delete this note?"
          description={`“${deleting.text.length > 80 ? `${deleting.text.slice(0, 80)}…` : deleting.text}” comes off this ${WHAT[target.kind]}. This can’t be undone.`}
          fields={[]}
          values={{}}
          submitLabel="Delete Note"
          submitVariant="destructive"
          onCancel={() => setDeleting(null)}
          onSave={() => {
            remove(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </Card>
  );
}

type Draft = { text: string; popUp: boolean };
const readDrafts = (v: string): Draft[] => {
  try {
    const x = JSON.parse(v || '[]');
    return Array.isArray(x) && x.length ? x : [{ text: '', popUp: false }];
  } catch {
    return [{ text: '', popUp: false }];
  }
};

/** Add Note: one note or several, each with its own Pop-up checkbox; Add Another Note adds a row, Remove takes one away */
function AddNotesDialog({ target, onSave, onCancel }: { target: NoteTarget; onSave: (list: Draft[]) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title="Add Notes"
      submitLabel="Save Notes"
      values={{ notes: JSON.stringify([{ text: '', popUp: false }]) }}
      fields={[
        {
          key: 'notes',
          label: 'Notes',
          validate: (v) => (readDrafts(v).some((d) => d.text.trim()) ? undefined : 'Write a note first.'),
          field: {
            kind: 'custom',
            render: (value, onChange, _values, error) => {
              const list = readDrafts(value);
              const set = (next: Draft[]) => onChange(JSON.stringify(next));
              return (
                <div className="hc-notes__drafts">
                  {list.map((d, i) => (
                    <div key={i} className="hc-notes__draft">
                      <div className="hc-notes__draft-head">
                        <span className="hc-medium-bold">{list.length > 1 ? `Note ${i + 1}` : 'Note'}</span>
                        {list.length > 1 && (
                          <Button variant="tertiary" size="small" onClick={() => set(list.filter((_, j) => j !== i))}>
                            Remove
                          </Button>
                        )}
                      </div>
                      <Input
                        label={list.length > 1 ? `Note ${i + 1}` : 'Note'}
                        hideLabel
                        type="multiline"
                        rows={3}
                        value={d.text}
                        autoFocus={i === list.length - 1}
                        error={i === 0 ? error : undefined}
                        placeholder={PLACEHOLDER[target.kind]}
                        onValueChange={(text) => set(list.map((x, j) => (j === i ? { ...x, text } : x)))}
                      />
                      <Checkbox label={popLabel(target)} checked={d.popUp} onChange={() => set(list.map((x, j) => (j === i ? { ...x, popUp: !x.popUp } : x)))} />
                    </div>
                  ))}
                  <Button variant="secondary" size="small" leadingIcon="plus" className="hc-notes__another" onClick={() => set([...list, { text: '', popUp: false }])}>
                    Add Another Note
                  </Button>
                </div>
              );
            },
          },
        },
      ]}
      onSave={(v) => onSave(readDrafts(v.notes).map((d) => ({ text: d.text.trim(), popUp: d.popUp })).filter((d) => d.text))}
      onCancel={onCancel}
    />
  );
}

/** Edit Note: the note and its Pop-up checkbox */
function EditNoteDialog({ target, note, onSave, onCancel }: { target: NoteTarget; note: RecordNote; onSave: (text: string, popUp: boolean) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title="Edit Note"
      submitLabel="Save Changes"
      values={{ text: note.text, popUp: note.popUp ? 'yes' : '' }}
      fields={[
        {
          key: 'text',
          label: 'Note',
          missingText: 'Write the note first.',
          field: {
            kind: 'custom',
            render: (value, onChange, _values, error) => (
              <Input label="Note" required type="multiline" rows={4} value={value} onValueChange={onChange} error={error} placeholder={PLACEHOLDER[target.kind]} />
            ),
          },
        },
        {
          key: 'popUp',
          label: 'Pop-up',
          optional: true,
          field: { kind: 'custom', render: (value, onChange) => <Checkbox label={popLabel(target)} checked={value === 'yes'} onChange={() => onChange(value === 'yes' ? '' : 'yes')} /> },
        },
      ]}
      onSave={(v) => onSave((v.text ?? '').trim(), v.popUp === 'yes')}
      onCancel={onCancel}
    >
      <p className="hc-small hc-muted">
        Last modified {whenLabel(note.modified)} by {note.by}
      </p>
    </FormDialog>
  );
}

/** The pop-up notes, shown each time the page opens (one turned on while it's open waits for the next time) */
export function NotesPopup({ target, seed }: { target: NoteTarget; seed?: NoteSeed }) {
  const { notes, stopPopUps } = useRecordNotes(target, seed);
  const popIds = () => notes.filter((n) => n.popUp).map((n) => n.id);
  const [open, setOpen] = useState<{ id: string; notes: string[] }>(() => ({ id: target.id, notes: popIds() }));
  // a new page (another room, appliance, task or project) shows its own
  useEffect(() => {
    if (open.id !== target.id) setOpen({ id: target.id, notes: popIds() });
  }, [target.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = notes.filter((n) => open.id === target.id && open.notes.includes(n.id));
  const close = () => setOpen({ id: target.id, notes: [] });
  if (shown.length === 0) return null;
  return (
    <FormDialog
      title={`Notes for ${target.kind === 'room' || target.kind === 'item' ? `the ${target.name}` : target.name}`}
      fields={[]}
      values={{}}
      submitLabel="Got It"
      cancelLabel={null}
      extraAction={{
        label: shown.length === 1 ? 'Stop Showing This' : 'Stop Showing These',
        variant: 'secondary',
        onClick: () => {
          stopPopUps(shown.map((n) => n.id));
          close();
        },
      }}
      onSave={close}
      onCancel={close}
    >
      <ul className="hc-notes__popup">
        {shown.map((n) => (
          <li key={n.id}>
            <p className="hc-medium">{n.text}</p>
            <span className="hc-small hc-muted">
              {n.modified === n.added ? 'Added' : 'Edited'} {whenLabel(n.modified)} · {n.by}
            </span>
          </li>
        ))}
      </ul>
    </FormDialog>
  );
}
