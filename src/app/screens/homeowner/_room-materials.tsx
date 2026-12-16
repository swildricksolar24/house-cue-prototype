import { TextDatePicker } from '../../../components/DatePicker/DatePicker';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Card } from '../../../components/Card/Card';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Upload } from '../../../components/Upload/Upload';
import { logActivity } from '../../prototype/activityLog';
import { usePrototype } from '../../prototype/PrototypeContext';
import { loadJson, saveJson } from '../../prototype/store';
import { FormDialog } from '../../shells/EditDialog';
import { LEVELS, materialsFor, materialsFromPhoto, renamedRoom, roomOwnName, roomType, type MaterialKey, type Room, type RoomMaterials } from './_rooms';
import './_media-dialogs.css';
import './C64-room-detail.css';

/**
 * Review change: the room's size and materials (Room detail, C64), filled in after the room is added: by hand, right on
 * the page (MaterialCards, saved as you go with an Undo row), or from a photo (Add from a Photo, RoomPhotoDialog). Not a
 * screen (no <CODE>- prefix).
 */

const OTHER = 'Other';

/* ---------------- Undo history ---------------- */

/** One change on the room page: what it was called ("Flooring") and the room as it was before it */
export type RoomChange = { label: string; before: Room };
/** Per room, for this visit; cleared by any sign-in or sign-out (prototype/newUser.ts) */
export const ROOM_UNDO_PREFIX = 'hc-room-undo-';
const historyKey = (fresh: boolean, id: string) => `${ROOM_UNDO_PREFIX}${fresh ? 'new-' : ''}${id}`;
export const loadRoomHistory = (fresh: boolean, id: string) => loadJson<RoomChange[]>('session', historyKey(fresh, id), []);
export const saveRoomHistory = (fresh: boolean, id: string, list: RoomChange[]) =>
  saveJson('session', historyKey(fresh, id), list.length ? list.slice(-50) : null);

/* ---------------- Cards ---------------- */

type RowKey = MaterialKey | 'roomName' | 'level';
type Row = { key: RowKey; label: string; options?: string[]; placeholder?: string; date?: boolean };

/** Review change: the room's fields in cards, grouped by what they're about; a card with nothing for this room is left out */
const GROUPS: { title: string; keys: RowKey[]; wide?: RowKey[] }[] = [
  // Review change: Room Name on its own line, then Level and Size side by side (Level is asked here, not in Add a Room)
  { title: 'Room', keys: ['roomName', 'level', 'size'], wide: ['roomName'] },
  { title: 'Floors', keys: ['flooring', 'floorSize', 'floorInstalled', 'floorCare'], wide: ['flooring'] },
  { title: 'Walls, Ceiling and Windows', keys: ['walls', 'wallsPainted', 'ceiling', 'windows', 'windowsInstalled'] },
  { title: 'Counters, Cabinets and Fixtures', keys: ['countertops', 'countertopCare', 'backsplash', 'cabinets', 'tubShower', 'tubShowerCaulked'] },
];

/**
 * Review change: the room's level, size and materials, every field open, in cards like My Home's Details tab (it was a
 * list of values you clicked to change). A dropdown saves as soon as you pick; Other opens a box for the name. A text box
 * saves on Enter or when you leave it; Esc puts it back. Each save goes to onCommit with its label, for the page's Undo row.
 */
export function MaterialCards({ room, onCommit }: { room: Room; onCommit: (next: Room, label: string) => void }) {
  // Review change: Room Name (optional for a typed room: empty, its title is its type) replaces Level
  const rows: Row[] = [
    { key: 'roomName', label: 'Room Name', placeholder: room.type ? `Optional, shows as ${room.type} without one` : 'e.g. Sunroom' },
    { key: 'level', label: 'Level', options: LEVELS },
    ...materialsFor(roomType(room), room.materials),
  ];
  const valueOf = (k: RowKey) => (k === 'roomName' ? roomOwnName(room) : k === 'level' ? room.level : (room.materials[k] ?? ''));
  const fromRoom = () => Object.fromEntries(rows.map((r) => [r.key, valueOf(r.key)])) as Record<RowKey, string>;
  const [drafts, setDrafts] = useState(fromRoom);
  // Other picked, before its name is typed
  const [otherOpen, setOtherOpen] = useState<Partial<Record<RowKey, boolean>>>({});
  // After a save or an Undo, the fields show the room as it now is
  const [seen, setSeen] = useState(room);
  if (seen !== room) {
    setSeen(room);
    setDrafts(fromRoom());
    setOtherOpen({});
  }
  const setDraft = (k: RowKey) => (v: string) => setDrafts((d) => ({ ...d, [k]: v }));

  const commit = (row: Row, value: string) => {
    setOtherOpen((o) => ({ ...o, [row.key]: false }));
    const v = value.trim();
    if (v === valueOf(row.key)) return;
    // Review change: a Room Name becomes the room's title; cleared, the title goes back to its type (an Other room
    // has no type, so its name stays)
    if (row.key === 'roomName') {
      const next = v || room.type;
      if (!next) return setDraft(row.key)(valueOf(row.key));
      return onCommit(renamedRoom(room, next), row.label);
    }
    // Level is optional
    if (row.key === 'level') return onCommit({ ...room, level: v }, row.label);
    const key = row.key;
    const materials: RoomMaterials = { ...room.materials };
    if (v) materials[key] = v;
    else delete materials[key];
    onCommit({ ...room, materials, fromPhoto: room.fromPhoto?.filter((k) => k !== key) }, row.label);
  };
  // Enter saves (by leaving the field), Esc puts the value back
  const keys = (row: Row) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault();
      e.target.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setDraft(row.key)(valueOf(row.key));
    }
  };

  const label = (row: Row) =>
    row.key !== 'roomName' && row.key !== 'level' && room.fromPhoto?.includes(row.key) ? (
      <span className="hc-c64-label">
        {row.label} <StatusPill label="From photo" tone="info" />
      </span>
    ) : (
      row.label
    );

  const field = (row: Row, wide: boolean) => {
    const cls = wide ? 'hc-c64-wide' : undefined;
    // Review change: a date is chosen on a calendar and saves when picked
    if (row.date)
      return <TextDatePicker key={row.key} className={cls} label={label(row)} value={valueOf(row.key)} onValueChange={(v) => commit(row, v)} years={[1950, 2026]} />;
    if (!row.options)
      return (
        <Input
          key={row.key}
          className={cls}
          label={label(row)}
          value={drafts[row.key]}
          placeholder={row.placeholder}
          onValueChange={setDraft(row.key)}
          onBlur={() => commit(row, drafts[row.key])}
          onKeyDown={keys(row)}
        />
      );
    const saved = valueOf(row.key);
    const other = !!otherOpen[row.key] || (!!saved && !row.options.includes(saved));
    return (
      <div key={row.key} className={['hc-c64-field', cls].filter(Boolean).join(' ')}>
        <Select
          label={label(row)}
          placeholder="Choose…"
          options={row.options.map((o) => ({ value: o, label: o }))}
          value={other ? OTHER : saved}
          onValueChange={(v) => {
            if (v !== OTHER) return commit(row, v);
            setOtherOpen((o) => ({ ...o, [row.key]: true }));
            setDraft(row.key)(saved && !row.options!.includes(saved) ? saved : '');
          }}
        />
        {other && (
          <Input
            label={`Other ${row.label}`}
            hideLabel
            placeholder={`Type the ${row.label.toLowerCase()}`}
            value={drafts[row.key]}
            autoFocus={!!otherOpen[row.key]}
            onValueChange={setDraft(row.key)}
            onBlur={() => drafts[row.key].trim() && commit(row, drafts[row.key])}
            onKeyDown={keys(row)}
          />
        )}
      </div>
    );
  };

  return (
    <div className="hc-c64-cards">
      {GROUPS.map((g) => {
        const shown = g.keys.map((k) => rows.find((r) => r.key === k)).filter((r): r is Row => !!r);
        if (!shown.length) return null;
        return (
          <Card key={g.title} padding="large" gap={3}>
            <h3 className="hc-large-bold">{g.title}</h3>
            <div className="hc-c64-grid">{shown.map((r) => field(r, !!g.wide?.includes(r.key) || shown.length === 1))}</div>
          </Card>
        );
      })}
    </div>
  );
}

/** The Undo row: what was just saved, and Undo for the last change this visit */
export function UndoRow({ note, top, onUndo }: { note: string | null; top?: RoomChange; onUndo: () => void }) {
  if (!top && !note) return null;
  return (
    <div className="hc-c64-undo">
      <p className="hc-small hc-c64-saved" role="status">
        <Icon name="check" size={16} /> {note ?? 'All changes saved'}
      </p>
      <Button variant="secondary" size="small" onClick={onUndo} disabled={!top}>
        {top ? `Undo ${top.label}` : 'Undo'}
      </Button>
    </div>
  );
}

type Stage = 'pick' | 'reading' | 'found';

/**
 * Add from a photo: take or upload a photo of the room, the agent reads the materials it can see (materialsFromPhoto, a
 * fixed guess in the prototype), and Add these fills in the ones still empty. Anything already filled in stays.
 */
export function RoomPhotoDialog({ room, onSave, onCancel }: { room: Room; onSave: (r: Room) => void; onCancel: () => void }) {
  const { device } = usePrototype();
  const [photo, setPhoto] = useState<{ name: string; url?: string } | null>(null);
  const [stage, setStage] = useState<Stage>('pick');
  const [error, setError] = useState<string>();
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => () => (photo?.url ? URL.revokeObjectURL(photo.url) : undefined), [photo]);

  const fields = materialsFor(roomType(room));
  const found = materialsFromPhoto(roomType(room));
  const foundRows = fields.filter((f) => found[f.key]);
  const fresh = foundRows.filter((f) => !room.materials[f.key]);

  const read = () => {
    if (!photo) {
      setError('Add a photo of the room first.');
      return false;
    }
    setStage('reading');
    timer.current = window.setTimeout(() => setStage('found'), 1200);
    return false;
  };

  const apply = () => {
    if (!fresh.length) return onCancel();
    const added = Object.fromEntries(fresh.map((f) => [f.key, found[f.key]])) as RoomMaterials;
    const fromPhoto = [...new Set([...(room.fromPhoto ?? []), ...(fresh.map((f) => f.key) as MaterialKey[])])];
    logActivity({ category: 'home', title: `Added ${room.name} materials from a photo`, detail: fresh.map((f) => f.label).join(', ') });
    onSave({ ...room, materials: { ...room.materials, ...added }, fromPhoto });
  };

  return (
    <FormDialog
      title="Add from a Photo"
      description={stage === 'found' ? undefined : 'Your agent reads the materials it can see. You check them before they’re saved.'}
      fields={[]}
      values={{}}
      busy={stage === 'reading'}
      submitLabel={stage === 'found' ? (fresh.length ? 'Add These' : 'Done') : stage === 'reading' ? 'Reading Photo…' : 'Read Photo'}
      cancelLabel={stage === 'found' && !fresh.length ? null : 'Cancel'}
      countsAsEdit={stage === 'found'}
      beforeSave={stage === 'found' ? undefined : read}
      onSave={apply}
      onCancel={onCancel}
      after={
        error && stage === 'pick' ? (
          <p className="hc-input__error hc-media__error" role="alert">
            {error}
          </p>
        ) : null
      }
    >
      {stage !== 'found' ? (
        <>
          {photo ? (
            <div className="hc-c64-photo">
              {photo.url ? <img src={photo.url} alt={photo.name} /> : <span className="hc-medium hc-muted">{photo.name}</span>}
              {stage === 'pick' && (
                <Button variant="secondary" size="small" onClick={() => setPhoto(null)}>
                  Choose Another Photo
                </Button>
              )}
            </div>
          ) : (
            <Upload
              accept="image/*"
              hint="JPG, PNG or HEIC"
              dropHint="Release to add your photo"
              onFiles={(files) => {
                const file = files.find((f) => f.type.startsWith('image/') || !f.type);
                if (!file) return;
                setPhoto({ name: file.name, url: URL.createObjectURL(file) });
                setError(undefined);
              }}
            />
          )}
          {device === 'mobile' && !photo && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setPhoto({ name: `${room.name} photo` });
                setError(undefined);
              }}
            >
              Take a Photo
            </Button>
          )}
        </>
      ) : (
        <div className="hc-c64-found">
          <p className="hc-medium">
            {fresh.length
              ? `Found ${fresh.length === 1 ? '1 material' : `${fresh.length} materials`} to add.`
              : 'Everything it found is already filled in.'}
          </p>
          <dl className="hc-c64-kv">
            {foundRows.map((f) => (
              <div key={f.key} className="hc-c64-kv__row">
                <dt className="hc-medium hc-muted">{f.label}</dt>
                <dd className="hc-medium-semibold">
                  {room.materials[f.key] ? (
                    <span className="hc-muted">Keeping {room.materials[f.key]}</span>
                  ) : (
                    found[f.key]
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </FormDialog>
  );
}
