import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { useFlow } from '../../prototype/flow';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { setupChecklist } from '../../data/sample';
import { FormDialog } from '../../shells/EditDialog';
import { useSetupFlow, useSetupProgress } from '../../shells/SetupFlow';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { RoomIcon } from './_c63-room-icon';
import { itemsInRoom, loadRooms, saveRooms, type Room } from './_rooms';
import { plural } from '../../format';
import './C63-rooms-materials.css';

// Review change: no Walls (column and dialog field removed). The rooms live in _rooms.ts, kept for the tab.

/** Review change: the room choices in the Add a room dialog; Other asks for a name */
const ROOM_TYPES = [
  'Bedroom', 'Primary bedroom', 'Bathroom', 'Half bath', 'Kitchen', 'Living room', 'Dining room', 'Family room', 'Office',
  'Laundry room', 'Hallway', 'Entryway', 'Garage', 'Basement', 'Attic', 'Patio', 'Other',
];

/** Floor choices in the Add a room dialog (review change) */
const FLOORS = ['Carpet', 'Ceramic tile', 'Concrete', 'Hardwood', 'Laminate', 'Oak', 'Porcelain tile', 'Vinyl plank', 'Other'];

/**
 * C63 Rooms and materials (list) — Figma mobile 215:12617 (batch 211:38894), web 215:15484 (batch 211:38895).
 * States: Empty 111:13329, Loading 111:13413, Error 111:13507 (+ web 111:13591/13697/13813). J1 Onboarding step 13.
 * Tapping a room opens C64 Room detail (next step).
 * Review change: Add a room opens a dialog (FormDialog: room from a dropdown, a name for Other, floor) instead of going to C64; the new room is added
 * to the list with 0 items.
 * Review change: each room has an Edit button at the right of its row (web table and mobile list) that opens the same
 * dialog filled in ("Edit <room>"). Rows aren't one big button any more: the room name opens C64.
 * Review change: each room has an icon on the left (RoomIcon, picked from its name), and Walls is removed everywhere.
 */
export default function RoomsMaterials(_: ScreenProps) {
  const { device, screenState: rawState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const pageState = useNewUserState(rawState, ['homeowner']);
  const flow = useFlow();
  // Review change: a room opens its own Room detail (?room=<id>); it always opened the Kitchen
  const openRoom = (r: Room) => flow.go('C64', `?room=${r.id}`);
  // Review change: the empty state (a new homeowner) starts with no rooms and shows the list once one is added (it stayed
  // on "No rooms yet", so an added room never showed)
  // Review change: rooms added or edited are kept for the tab (_rooms.ts) and counted on the Dashboard. The empty state
  // picked on the prototype bar (not a new homeowner) starts empty and isn't kept.
  const fresh = useNewUser() === 'homeowner';
  const kept = fresh || pageState !== 'empty';
  const [rooms, setRoomList] = useState<Room[]>(() => (kept ? loadRooms(fresh) : []));
  const setRooms = (next: (list: Room[]) => Room[]) =>
    setRoomList((list) => {
      const updated = next(list);
      if (kept) saveRooms(fresh, updated);
      return updated;
    });
  const screenState = pageState === 'empty' && rooms.length ? 'default' : pageState;
  // Review change: each room's Connected items is the number of the home's items in it, the ones its Room detail lists
  // (the sample counts didn't match: Kitchen said 6 with 3 items there)
  const shown = rooms.map((r) => {
    const n = itemsInRoom(r.name, fresh).length;
    return { ...r, items: n, summary: r.summary.replace(/\d+ items?$/, plural(n, 'item')) };
  });
  // Review change: once the new homeowner has added a room, "Next: add items" at the bottom takes them on to their
  // systems and appliances (C05). From the Dashboard's setup checklist it saves this step (Rooms done) and opens the
  // Systems and appliances step, as Save does; otherwise it opens the Systems and appliances list.
  const { fromSetup, goToStep } = useSetupFlow();
  const { markStepDone } = useSetupProgress();
  const showNext = fresh && rooms.length > 0 && screenState === 'default';
  const nextToAppliances = () => {
    if (!fromSetup) return flow.go('C05', '?view=items');
    markStepDone('rooms');
    goToStep(setupChecklist.findIndex((i) => i.id === 'systems') + 1);
  };
  const nextButton = (full: boolean) => (
    <div className={full ? 'hc-c63-next' : 'hc-c63-next hc-c63-next--web'}>
      <Button fullWidth={full} onClick={nextToAppliances}>
        Next: add items
      </Button>
    </div>
  );
  const [adding, setAdding] = useState(false);
  const addRoom = () => setAdding(true);
  const [editing, setEditing] = useState<Room | null>(null);
  // Review change: the room whose Delete room was pressed in its Edit dialog (asks before deleting)
  const [deleting, setDeleting] = useState<Room | null>(null);
  const roomFields = [
    { key: 'name', label: 'Room name', field: { kind: 'text' as const, placeholder: 'e.g. Guest bedroom' } },
    { key: 'floor', label: 'Floor', field: { kind: 'select' as const, options: FLOORS } },
  ];
  // Review change: adding a room picks it from a dropdown (was a text box); Other shows a Room name box
  const addFields = [
    { key: 'type', label: 'Room', field: { kind: 'select' as const, options: ROOM_TYPES } },
    { key: 'name', label: 'Room name', field: { kind: 'text' as const, placeholder: 'e.g. Sunroom' }, showIf: (v: Record<string, string>) => v.type === 'Other' },
    roomFields[1],
  ];
  const editDialog = editing && (
    <FormDialog
      title={`Edit ${editing.name}`}
      description="Change the room's name or floor. Its items stay with it."
      fields={roomFields}
      values={{ name: editing.name, floor: FLOORS.includes(editing.floor) ? editing.floor : 'Other' }}
      onSave={(v) => {
        setRooms((list) =>
          list.map((r) =>
            r.id === editing.id
              ? {
                  ...r,
                  name: v.name,
                  floor: v.floor,
                  // Keep the fuller description unless the floor changed
                  summary: v.floor === r.floor ? r.summary : `${v.floor} · ${plural(r.items, 'item')}`,
                }
              : r,
          ),
        );
        setEditing(null);
      }}
      onCancel={() => setEditing(null)}
      // Review change: Delete room, next to Cancel and Save; asks first
      extraAction={{
        label: 'Delete room',
        onClick: () => {
          setDeleting(editing);
          setEditing(null);
        },
      }}
    />
  );
  const deleteDialog = deleting && (
    <FormDialog
      title={`Delete ${deleting.name}?`}
      description={
        deleting.items
          ? `The room is removed from your home record. Its ${plural(deleting.items, 'item')} stay in your home, just not linked to a room.`
          : 'The room is removed from your home record.'
      }
      fields={[]}
      values={{}}
      submitLabel="Delete room"
      submitVariant="destructive"
      onSave={() => {
        setRooms((list) => list.filter((r) => r.id !== deleting.id));
        setDeleting(null);
      }}
      onCancel={() => setDeleting(null)}
    />
  );
  const editButton = (r: Room) => (
    <Button variant="secondary" size="tiny" className="hc-c63-edit" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>
      Edit
    </Button>
  );
  const addDialog = adding && (
    <FormDialog
      title="Add a room"
      description="Track its materials and finishes. You can add items to it later."
      fields={addFields}
      values={{ type: '', name: '', floor: '' }}
      submitLabel="Add room"
      onSave={(v) => {
        const name = v.type === 'Other' ? v.name : v.type;
        setRooms((list) => [
          ...list,
          { id: `room-${list.length + 1}`, name, floor: v.floor, items: 0, summary: `${v.floor} · 0 items` },
        ]);
        setAdding(false);
      }}
      onCancel={() => setAdding(false)}
    />
  );

  const state =
    screenState === 'empty' ? (
      <StateBlock title="No rooms yet" body="Add rooms to track materials and finishes." actionLabel="Add a room" onAction={addRoom} />
    ) : screenState === 'error' ? (
      <StateBlock kind="error" title="Couldn’t load rooms" body="Check your connection and try again. Nothing was lost." actionLabel="Try again" />
    ) : screenState === 'loading' ? (
      <div className="hc-c63-stack">
        <SkeletonCard label="Loading rooms" />
        <SkeletonCard label="Loading rooms" />
        <SkeletonCard label="Loading rooms" />
      </div>
    ) : null;

  if (device === 'mobile') {
    return (
      // Review change: Back returns to the Dashboard (the Your home card), as on Systems and appliances; it went to the
      // journey's previous step, Add an item
      <MobileShell header={{ title: 'Rooms', onBack: () => flow.go('C08') }} tab="home">
        <div className="hc-c63-list">
          {state ??
            shown.map((r) => (
              <div key={r.id} className="hc-c63-row-wrap">
                <button type="button" className="hc-c63-row" onClick={() => openRoom(r)}>
                  <RoomIcon name={r.name} />
                  <span className="hc-c63-row__text">
                    <span className="hc-medium-semibold">{r.name}</span>
                    <span className="hc-small hc-muted">{r.summary}</span>
                  </span>
                </button>
                {editButton(r)}
              </div>
            ))}
          {/* Review change: with no rooms the No rooms yet card has the only Add a room, like web (it showed twice) */}
          {screenState !== 'empty' && (
            <div className="hc-c63-actions">
              <Button variant="secondary" onClick={addRoom}>
                Add a room
              </Button>
            </div>
          )}
          {!state && (
            <button type="button" className="hc-c63-link" disabled>
              Record a video walkthrough
            </button>
          )}
          {showNext && nextButton(true)}
        </div>
        {addDialog}
        {editDialog}
        {deleteDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        <header className="hc-c63-web__head">
          <div>
            <h1 className="hc-h2">Rooms and materials</h1>
            {/* Review change: the new homeowner hasn't said how many rooms yet */}
            {pageState !== 'empty' && <p className="hc-medium hc-muted">3 bed, 2 bath</p>}
          </div>
          <Button variant="secondary">Video walkthrough</Button>
          <Button onClick={addRoom}>Add a room</Button>
        </header>
        {/* Review change: with no rooms (or loading / an error) the card shows only its message, without the column
            headings (Room, Floor, Connected items sat over an empty table) */}
        {state ? (
          <div className="hc-c63-table">{state}</div>
        ) : (
          <div className="hc-c63-table" role="table" aria-label="Rooms">
            <div className="hc-c63-table__head" role="row">
              <span role="columnheader">Room</span>
              <span role="columnheader">Floor</span>
              {/* Review change: "Items" → "Connected items" */}
              <span role="columnheader">Connected items</span>
              <span role="columnheader" className="hc-visually-hidden">
                Actions
              </span>
            </div>
            {shown.map((r) => (
              <div key={r.id} className="hc-c63-table__row" role="row">
                <span role="cell" className="hc-c63-table__room">
                  <RoomIcon name={r.name} />
                  <button type="button" className="hc-c63-table__name hc-focus-ring" onClick={() => openRoom(r)}>
                    {r.name}
                  </button>
                </span>
                <span role="cell">{r.floor}</span>
                <span role="cell">{r.items}</span>
                <span role="cell" className="hc-c63-table__edit">
                  {editButton(r)}
                </span>
              </div>
            ))}
          </div>
        )}
        {showNext && nextButton(false)}
      </div>
      {addDialog}
      {editDialog}
      {deleteDialog}
    </WebShell>
  );
}
