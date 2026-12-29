import { useState } from 'react';
import { TabTitle } from '../../shells/Explainer';
import { Button } from '../../../components/Button/Button';
import { DataTable, TableAddButton } from '../../../components/DataTable/DataTable';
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
import { itemsInRoomOf, loadRooms, roomType, saveRooms, type Room } from './_rooms';
import { fromRoomForm, ROOM_FORM_FIELDS, roomFormValues } from './_room-form';
import { docsOfRoom, useHomeDocs } from './_documents';
import { roomJobs } from './_room-records';
import { plural } from '../../format';
import { useEmbedded } from '../../shells/Embedded';
import './C63-rooms-materials.css';

// Review change: no Walls (column and dialog field removed). The rooms live in _rooms.ts, kept for the tab.

// Review change: the room types (ROOM_TYPES) and the Add a Room fields live in _rooms.ts and _room-form.ts

// Review change: Add a room asks only what the room is, its name and its level (which floor of the house); flooring and
// the other materials are filled in on the room's own page (C64), by hand or from a photo

/**
 * C63 Rooms and materials (list) — Figma mobile 215:12617 (batch 211:38894), web 215:15484 (batch 211:38895).
 * States: Empty 111:13329, Loading 111:13413, Error 111:13507 (+ web 111:13591/13697/13813). J1 Onboarding step 13.
 * Tapping a room opens C64 Room detail (next step).
 * Review change: Add a room opens a dialog (FormDialog: room from a dropdown, a name for Other, level) instead of going to C64; the new room is added
 * to the list with 0 items.
 * Review change: a room is edited (name, level) and deleted on its own page (C64, the pencil by its name); the whole row
 * opens it. The table is Room, Level and Appliances.
 * Review change: each room has an icon on the left (RoomIcon, picked from its name), and Walls is removed everywhere.
 */
export default function RoomsMaterials(_: ScreenProps) {
  const { device, screenState: rawState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const pageState = useNewUserState(rawState, ['homeowner']);
  const flow = useFlow();
  const embedded = useEmbedded();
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
  const home = useHomeDocs();
  // Review change: each room's Connected items is the number of the home's items in it, the ones its Room detail lists
  // (the sample counts didn't match: Kitchen said 6 with 3 items there)
  const shown = rooms.map((r) => {
    const inRoom = itemsInRoomOf(r, fresh);
    const n = inRoom.length;
    // Review change: and its documents and open jobs, counted as the room's page counts them
    const docCount = docsOfRoom(home.docs, r, inRoom).length;
    const openJobs = roomJobs(r, inRoom).filter((j) => j.open).length;
    // Review change: the phone list matches the table: level, appliances, documents and open jobs (no flooring)
    return {
      ...r,
      items: n,
      docCount,
      openJobs,
      // Review change: no level (Level was removed)
      summary: [plural(n, 'appliance'), plural(docCount, 'document'), plural(openJobs, 'open project')].filter(Boolean).join(' · '),
    };
  });
  // Review change: once the new homeowner has added a room, "Next: add items" at the bottom takes them on to their
  // systems and appliances (C05). From the Dashboard's setup checklist it saves this step (Rooms done) and opens the
  // Systems and appliances step, as Save does; otherwise it opens the Systems and appliances list.
  const { fromSetup, goToStep } = useSetupFlow();
  const { markStepDone } = useSetupProgress();
  const showNext = fresh && rooms.length > 0 && screenState === 'default';
  const nextToAppliances = () => {
    if (!fromSetup) return flow.go('C95', '?tab=appliances');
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
  const addDialog = adding && (
    <FormDialog
      title="Add a room"
      description="Add its materials and items on the room's page."
      fields={ROOM_FORM_FIELDS}
      values={roomFormValues()}
      submitLabel="Add room"
      onSave={(v) => {
        // Review change: Room Type, then an optional Room Name (the title when given); no Level
        const { type, name } = fromRoomForm(v);
        setRooms((list) => [...list, { id: `room-${Date.now().toString(36)}`, name, type, level: '', items: 0, materials: {} }]);
        setAdding(false);
      }}
      onCancel={() => setAdding(false)}
    />
  );

  // Review change: the rooms use the shared DataTable: search, sort by a column (the counts sort as numbers), drag
  // columns into another order; on the phone the same rooms as rows, with search and Sort by. No column to filter by.
  type Shown = (typeof shown)[number];
  const roomsTable = (
    <DataTable<Shown>
      id="rooms-list"
      label="rooms"
      // Review change: Search and Sort icons, then Add Room, on one line (Add Room was by the title / under the list)
      compactTools
      actions={<TableAddButton label="Add Room" onClick={addRoom} compact={device === 'mobile'} />}
      layout={device === 'mobile' ? 'list' : 'table'}
      rows={shown}
      rowKey={(r) => r.id}
      onRowClick={openRoom}
      searchText={(r) => [roomType(r), r.summary].join(' ')}
      wrapClassName="hc-c63-table"
      tableClassName="hc-c63-grid"
      columns={[
        {
          key: 'room',
          label: 'Room',
          className: 'hc-c63-col-room',
          value: (r) => r.name,
          render: (r) => (
            <span className="hc-c63-table__room">
              <RoomIcon name={roomType(r)} />
              <span className="hc-c63-table__name">{r.name}</span>
            </span>
          ),
        },
        // Review change: "Items" → "Connected items" → "Appliances"
        { key: 'appliances', label: 'Appliances', className: 'hc-c63-col-count', value: (r) => r.items, render: (r) => r.items },
        { key: 'documents', label: 'Documents', className: 'hc-c63-col-count', value: (r) => r.docCount, render: (r) => r.docCount },
        { key: 'open-projects', label: 'Open Projects', className: 'hc-c63-col-count', value: (r) => r.openJobs, render: (r) => r.openJobs },
      ]}
      renderList={(list) => (
        <div className="hc-c63-stack">
          {list.map((r) => (
            <div key={r.id} className="hc-c63-row-wrap">
              <button type="button" className="hc-c63-row" onClick={() => openRoom(r)}>
                <RoomIcon name={roomType(r)} />
                <span className="hc-c63-row__text">
                  <span className="hc-medium-semibold">{r.name}</span>
                  <span className="hc-small hc-muted">{r.summary}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    />
  );

  const state =
    screenState === 'empty' ? (
      <StateBlock title="No rooms yet" body="Add rooms to track materials and finishes." actionLabel="Add Room" onAction={addRoom} />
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
          {state ?? roomsTable}
          {/* Review change: with no rooms the No rooms yet card has the only Add a room, like web (it showed twice) */}
          {state && screenState !== 'empty' && (
            <div className="hc-c63-actions">
              <Button variant="secondary" onClick={addRoom}>
                Add Room
              </Button>
            </div>
          )}
          {showNext && nextButton(true)}
        </div>
        {addDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        <header className="hc-c63-web__head">
          <div>
            {/* Review change: on the Home page's Rooms tab (C95), a section title (h2) */}
            {/* Review change: on a property's Rooms no title on screen: the highlighted menu item names it (kept for screen
                readers) */}
            {embedded ? (
              <TabTitle>
                <h2 className="hc-visually-hidden">Rooms and Materials</h2>
              </TabTitle>
            ) : (
              <h1 className="hc-h2">Rooms and Materials</h1>
            )}
          </div>
          {state && <Button onClick={addRoom}>Add Room</Button>}
        </header>
        {/* Review change: with no rooms (or loading / an error) the card shows only its message, without the column
            headings (Room, Floor, Connected items sat over an empty table) */}
        {state ? (
          <div className="hc-c63-table">{state}</div>
        ) : (
          // Review change: the whole row opens the room (its name was the only link, with an Edit button at the end)
          roomsTable
        )}
        {showNext && nextButton(false)}
      </div>
      {addDialog}
    </WebShell>
  );
}
