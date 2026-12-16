import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { Button } from '../../../components/Button/Button';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useEffect, useReducer, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { logActivity } from '../../prototype/activityLog';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { onActivateKey } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { plural } from '../../format';
import { TaskIcon } from './_task-icon';
import { Icon } from '../../../components/Icon/Icon';
import { FormDialog } from '../../shells/EditDialog';
import { itemsInRoomOf, loadRooms, renamedRoom, SAMPLE_ROOMS, saveRooms, updateRoom, type Room } from './_rooms';
import { fromRoomForm, ROOM_FORM_FIELDS, roomFormValues } from './_room-form';
import { loadRoomHistory, MaterialCards, RoomPhotoDialog, saveRoomHistory, UndoRow } from './_room-materials';
import { roomDocs, roomHistory, roomUpcoming } from './_room-records';
import { planTaskId } from './_saved-tasks';
import { RecordDialog, type RecordView } from './_record-dialog';
import { DocumentDialog, useDocBulk, type DocView } from './_document-dialog';
import { DocumentsTable } from './_documents-table';
import type { HistoryKind } from './_item-details';
import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { AddDocumentDialog } from './_c24-add-document';
import { OWNER_STAGE_LABEL, shortIso } from './_owner-jobs';
import { PageTabs } from './_page-tabs';
import { AddApplianceDialog } from './_add-appliance-dialog';
import { homeTab, ITEM_DIALOG_STATE, propertiesPath } from './_home-links';
import { ItemDialog, type ItemBack } from './_item-dialog';
import './C79-portfolio-dashboard.css';
import './C40-my-jobs.css';
import './C64-room-detail.css';
import { DataTable } from '../../../components/DataTable/DataTable';

/**
 * C64 Room detail — Figma mobile 215:12712 (batch 211:38896), web 215:15651 (batch 211:38897). J1 Onboarding step 14.
 * Review change: the room tapped on Rooms and materials (?room=<id>, from _rooms.ts), not always the Kitchen, and its
 * appliances: the home's systems and appliances in that room (itemsInRoom), each opening its item page (C23, which goes
 * back here). With none, "No appliances in this room yet" and Add an Appliance (the Systems and appliances form, this
 * room chosen). Without ?room= (the journey step) it's the first room.
 * Review change: one column: Size and Materials (Add from a Photo at its top), then Appliances, then the Undo row. Each
 * value is edited where it is and saved as you go (MaterialCards), like My Home's Property tab; empty ones say "Add".
 * The pencil by the name changes the name or level, or deletes the room. It sits under My Home (its Rooms tab).
 * Review change: under the name, the room's level and how many appliances, documents and jobs it has; then tabs (kept in
 * the address, ?tab=) in place of one long page: Materials, Appliances (Add Appliance), Documents (Add Document: the
 * room's own, or one of its appliances') and Jobs (open ones, then past ones from its appliances' history; New Job
 * starts with this room). Add contents is gone.
 */
/** History's Type pill: the same tones as an appliance's History */
const HISTORY_TONE: Record<HistoryKind, StatusTone> = { Project: 'info', Task: 'success', 'Check-up': 'neutral' };

export default function RoomDetail(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const fresh = useNewUser() === 'homeowner';
  const propName = usePropertyAddress();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [dialog, setDialog] = useState<'photo' | 'room' | 'delete' | 'doc' | 'item' | null>(null);
  // Review change: an Upcoming or History row opens its details in a pop-up (_record-dialog.tsx); from History, the
  // appliance it was done on can be opened from there
  const [record, setRecord] = useState<{ view: RecordView; itemId?: string } | null>(null);
  const [docView, setDocView] = useState<{ doc: DocView; itemId?: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // Review change: the room page sits under My Home (its Rooms tab), not the Dashboard: back and the breadcrumb go there
  const backToRooms = () => flow.go('C95', '?tab=rooms');
  // Back (phone app bar, web breadcrumb arrow) returns to the screen you were on; with none, My Home's Rooms tab
  const navigate = useNavigate();
  const rooms = loadRooms(fresh);
  const room = rooms.find((r) => r.id === params.get('room')) ?? rooms[0] ?? (fresh ? null : SAMPLE_ROOMS[0]);
  // Review change: under any name the room has gone by, so renaming it keeps its appliances
  const items = room ? itemsInRoomOf(room, fresh) : [];
  const docs = room ? roomDocs(room, items, fresh) : [];
  // Review change: a room document's pop-up view (and its appliance, for Open Appliance); Previous and Next use the same
  const roomDocView = (d: (typeof docs)[number]): { doc: DocView; itemId?: string } => ({ doc: { id: d.id ?? `${room?.id}-${d.key}`, title: d.title, tag: d.tag, tone: d.tone, for: d.for, meta: d.meta }, itemId: d.itemId });
  const upcoming = room ? roomUpcoming(room, items, fresh) : [];
  const done = room ? roomHistory(items) : [];
  const name = room?.name ?? 'Room';
  const history = room ? loadRoomHistory(fresh, room.id) : [];
  // The "… saved" note is for the room it was saved on
  const roomId = room?.id;
  useEffect(() => setNote(null), [roomId]);
  const top = history[history.length - 1];

  // Every change saves at once and goes on the room's Undo history (log: false when the change logged itself)
  const commit = (next: Room, label: string, log = true) => {
    if (!room) return;
    saveRoomHistory(fresh, room.id, [...history, { label, before: room }]);
    updateRoom(fresh, room.id, () => next);
    if (log) logActivity({ category: 'home', title: `Updated ${next.name}`, detail: label });
    setNote(`${label} saved`);
    setDialog(null);
    refresh();
  };
  const undo = () => {
    if (!room || !top) return;
    saveRoomHistory(fresh, room.id, history.slice(0, -1));
    updateRoom(fresh, room.id, () => top.before);
    logActivity({ category: 'home', title: `Undid a change to ${top.before.name}`, detail: top.label });
    setNote(`${top.label} undone`);
    refresh();
  };

  const dialogs =
    room && dialog === 'photo' ? (
      <RoomPhotoDialog room={room} onSave={(next) => commit(next, 'Photo Materials', false)} onCancel={() => setDialog(null)} />
    ) : room && dialog === 'room' ? (
      // Review change: Room Type and Room Name, as in Add a Room (Level was removed), and Delete Room
      <FormDialog
        title={`Edit ${name}`}
        description="Its appliances and materials stay with it."
        fields={ROOM_FORM_FIELDS}
        values={roomFormValues(room)}
        onSave={(v) => {
          const { type, name: next } = fromRoomForm(v);
          if (type === room.type && next === room.name) return setDialog(null);
          commit({ ...renamedRoom(room, next), type }, type !== room.type ? 'Room Type' : 'Room Name');
        }}
        onCancel={() => setDialog(null)}
        extraAction={{ label: 'Delete Room', onClick: () => setDialog('delete') }}
      />
    ) : room && dialog === 'item' ? (
      // Review change: Add Appliance is a pop-up here (it went to the Systems and appliances form and back)
      <AddApplianceDialog
        room={name}
        onSaved={() => {
          setDialog(null);
          refresh();
        }}
        onCancel={() => setDialog(null)}
      />
    ) : room && dialog === 'doc' ? (
      // Linked to starts on this room; linked to one of its appliances, the document is kept with that item (its page shows it too)
      <AddDocumentDialog
        // Review change: linked to this room to start with; any other rooms, appliances and jobs can be added
        links={[{ kind: 'room', id: room.id, label: name }]}
        onCancel={() => setDialog(null)}
        onAdd={(d) => {
          logActivity({ category: 'home', title: `Added ${d.title}`, detail: d.linked });
          setNote('Document saved');
          setDialog(null);
          refresh();
        }}
      />
    ) : room && dialog === 'delete' ? (
      <FormDialog
        title={`Delete ${name}?`}
        description={
          items.length
            ? `The room is removed from your home record. Its ${plural(items.length, 'appliance')} ${items.length === 1 ? 'stays' : 'stay'} in your home, just not linked to a room.`
            : 'The room is removed from your home record.'
        }
        fields={[]}
        values={{}}
        submitLabel="Delete Room"
        submitVariant="destructive"
        onSave={() => {
          saveRooms(fresh, rooms.filter((r) => r.id !== room.id));
          saveRoomHistory(fresh, room.id, []);
          logActivity({ category: 'home', title: `Deleted ${room.name}` });
          backToRooms();
        }}
        onCancel={() => setDialog(null)}
      />
    ) : null;
  // A clean pencil by the room's name opens its name and level
  const editRoom = (
    <button type="button" className="hc-c64-edit hc-focus-ring" aria-label={`Edit ${name}`} onClick={() => setDialog('room')}>
      <Icon name="edit" size={20} />
    </button>
  );
  // Review change: an appliance opens as a pop-up right here in the room (?item=<id>; it was on the property's
  // Appliances tab). Back or × closes it and you're still in the room
  const openItemId = params.get('item');
  // Review change: from the Documents tab an appliance's document opens the pop-up on its Documents tab (?itab=)
  const openItem = (id: string, itemTab?: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('item', id);
        if (itemTab) next.set('itab', itemTab);
        else next.delete('itab');
        return next;
      },
      { state: ITEM_DIALOG_STATE },
    );
  // Review change: Open Appliance from a document or record pop-up gives the appliance pop-up Back to it
  const [itemBack, setItemBack] = useState<ItemBack | null>(null);
  useEffect(() => {
    if (!openItemId) setItemBack(null);
  }, [openItemId]);
  const closeItem = () => {
    setItemBack(null);
    if ((location.state as { itemDialog?: boolean } | null)?.itemDialog) return navigate(-1);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('item');
        next.delete('itab');
        return next;
      },
      { replace: true },
    );
  };
  // Review change: Previous and Next go through this room's appliances (the address changes in place)
  const goItem = (id: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('item', id);
        // another appliance opens on its Overview
        next.delete('itab');
        return next;
      },
      { replace: true, state: location.state },
    );
  const itemDialog = openItemId && (
    <ItemDialog
      current={openItemId}
      ids={items.map((i) => i.id)}
      onGo={goItem}
      onClose={closeItem}
      back={itemBack ? { label: itemBack.label, onClick: () => (closeItem(), itemBack.onClick()) } : undefined}
    />
  );
  const addItem = () => setDialog('item');

  const noRoom = <StateBlock title="No rooms yet" body="Add rooms to track materials and finishes." actionLabel="Add Room" onAction={backToRooms} />;
  const heading = device === 'mobile' ? 'hc-medium-semibold' : 'hc-large-bold';
  const mobile = device === 'mobile';

  // A tab's heading, with its count and button on the right
  // Review change: just the number next to the title (was "3 appliances"), in the same badge as the tab's count
  const section = (id: string, title: string, count: number | null, action: ReactNode, body: ReactNode) => (
    <section className="hc-c64-section" aria-labelledby={`hc-c64-${id}`}>
      <header className="hc-c64-section__head">
        <div className="hc-c64-section__title">
          <h2 id={`hc-c64-${id}`} className={heading}>
            {title}
          </h2>
          {count !== null && <span className="hc-c79-tab__count">{count}</span>}
        </div>
        {action}
      </header>
      {body}
    </section>
  );
  // Review change: primary buttons (were secondary): Add Appliance, Add Document, New Job
  const add = (label: string, onClick: () => void) => (
    <Button variant="primary" size="small" leadingIcon="plus" onClick={onClick}>
      {label}
    </Button>
  );

  // My jobs' rows: an icon tile, the name with a line under it, the columns (web), a pill at the right
  // Review change: through the shared DataTable: search, sort by any column, filter (For, Done by and the status column)
  // and drag columns into another order; on the phone the same rows as a list, with search, filter and Sort by
  type Row = { key: string; icon: ReactNode; title: string; sub: string; cells: string[]; mobileSub: string; status: string; pill: ReactNode; onClick?: () => void };
  const FILTER_COLS = ['For', 'Done by'];
  // Review change: bulk Download and Share for the room's documents (picked in the table, or after Select on the phone)
  const docBulk = useDocBulk();
  const rows = (id: string, cols: string[], list: Row[]) => (
    <DataTable<Row>
      id={`room-${id}`}
      label={cols[0] === 'What' ? 'history' : cols[0] === 'Upcoming' ? 'upcoming items' : `${cols[0].toLowerCase()}s`}
      layout={mobile ? 'list' : 'table'}
      rows={list}
      rowKey={(r) => r.key}
      onRowClick={list.some((r) => r.onClick) ? (r) => r.onClick?.() : undefined}
      searchText={(r) => [r.sub, r.mobileSub].join(' ')}
      wrapClassName="hc-c40-table-wrap hc-c40-table-wrap--flush"
      tableClassName="hc-c40-table hc-c64-table"
      columns={[
        {
          key: 'name',
          label: cols[0],
          rowHeader: true,
          value: (r) => r.title,
          render: (r) => (
            <div className="hc-c40-job-cell">
              <span className="hc-c40-job-icon" aria-hidden>
                {r.icon}
              </span>
              <div className="hc-c40-job">
                <span>{r.title}</span>
                {r.sub && <span className="hc-small hc-muted">{r.sub}</span>}
              </div>
            </div>
          ),
        },
        ...cols.slice(1, -1).map((label, i) => ({
          key: label.toLowerCase().replace(/\s+/g, '-'),
          label,
          filter: FILTER_COLS.includes(label),
          value: (r: Row) => r.cells[i],
          render: (r: Row) => r.cells[i],
        })),
        { key: 'status', label: cols[cols.length - 1], filter: true, value: (r) => r.status, render: (r) => r.pill },
      ]}
      renderList={(shown) => (
        <div className="hc-c40-tenant-list">
          {shown.map((r) => (
            <div
              key={r.key}
              className={r.onClick ? 'hc-c40-tenant-row hc-c40-tenant-row--link' : 'hc-c40-tenant-row'}
              onClick={r.onClick}
              onKeyDown={r.onClick ? onActivateKey(r.onClick) : undefined}
              role={r.onClick ? 'button' : undefined}
              tabIndex={r.onClick ? 0 : undefined}
            >
              <span className="hc-c40-job-icon" aria-hidden>
                {r.icon}
              </span>
              <div className="hc-c40-tenant-row__text">
                <p className="hc-medium-semibold">{r.title}</p>
                <p className="hc-small hc-muted">{r.mobileSub}</p>
              </div>
              {r.pill}
            </div>
          ))}
        </div>
      )}
    />
  );

  // Review change: just the cards (the Size and Materials heading and Add from a Photo are gone for now; the photo
  // pop-up, RoomPhotoDialog, is still here to bring back). key: each room starts with its own fields
  const materials = room && <MaterialCards key={room.id} room={room} onCommit={commit} />;
  const appliances = section(
    'appliances',
    'Appliances',
    items.length || null,
    items.length > 0 && add('Add Appliance', addItem),
    items.length === 0 ? (
      <StateBlock
        title="No appliances in this room yet"
        body={`Add the systems and appliances in your ${name.toLowerCase()} to track their care.`}
        actionLabel="Add Appliance"
        onAction={addItem}
      />
    ) : (
      /* The Systems and appliances rows: icon, name, model and year under it, status on the right */
      <div className="hc-c40-tenant-list">
        {items.map((i) => (
          <div key={i.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => openItem(i.id)} onKeyDown={onActivateKey(() => openItem(i.id))} role="button" tabIndex={0}>
            <span className="hc-c40-job-icon" aria-hidden>
              <TaskIcon kind={i.icon} />
            </span>
            <div className="hc-c40-tenant-row__text">
              <p className="hc-medium-semibold">{i.name}</p>
              <p className="hc-small hc-muted">{i.installed ? `${i.model} · ${i.installed}` : i.model}</p>
            </div>
            <StatusPill label={i.status} tone={i.tone} />
          </div>
        ))}
      </div>
    ),
  );
  const documents = section(
    'documents',
    'Documents',
    docs.length || null,
    docs.length > 0 && add('Add Document', () => setDialog('doc')),
    docs.length === 0 ? (
      <StateBlock
        title="No documents for this room yet"
        body="Add receipts, manuals, warranties, permits or photos of work done here."
        actionLabel="Add Document"
        onAction={() => setDialog('doc')}
      />
    ) : (
      <>
      {docBulk.note}
      {/* Review change: the shared documents table (Document, Type, For, Details), as on Documents (was the room tabs'
          table: Document, For, Type); a row opens the document pop-up, Open Appliance there */}
      <DocumentsTable
        id="room-documents"
        mobile={mobile}
        rows={docs.map((d) => {
          const v = roomDocView(d).doc;
          return { id: v.id, title: d.title, tag: d.tag, tone: d.tone, for: d.for, details: d.meta, meta: [d.for, d.meta].filter(Boolean).join(' · ') };
        })}
        onOpen={(r) => {
          const d = docs.find((x) => roomDocView(x).doc.id === r.id);
          if (d) setDocView(roomDocView(d));
        }}
        bulkActions={(picked, clear) =>
          docBulk.actions(
            picked.flatMap((r) => {
              const d = docs.find((x) => roomDocView(x).doc.id === r.id);
              return d ? [roomDocView(d).doc] : [];
            }),
            clear,
          )
        }
      />
      </>
    ),
  );
  const newJob = () => flow.go('C13', `?from=jobs&room=${encodeURIComponent(name)}`);
  // Review change: Upcoming and History (were one Projects tab), the same as an appliance's pop-up: Upcoming is the
  // room's open projects, then the upkeep due for its appliances; History is what was done on them, newest first
  const upcomingSection = section(
    'upcoming',
    'Upcoming',
    upcoming.length || null,
    upcoming.length > 0 && add('New Project', newJob),
    upcoming.length === 0 ? (
      <StateBlock title="Nothing coming up in this room" body={`Open projects and scheduled upkeep for your ${name.toLowerCase()} and its appliances show up here.`} actionLabel="New Project" onAction={newJob} />
    ) : (
      rows(
        'upcoming',
        ['Upcoming', 'For', 'When', 'Status'],
        upcoming.map((u) => {
          if (u.kind === 'project') {
            const when = u.job.stage === 'booked' && u.job.visit ? u.job.visit : u.job.needBy ? `Needed by ${shortIso(u.job.needBy)}` : 'Open';
            return {
              key: u.key,
              icon: <TaskIcon kind="wrench" />,
              title: u.job.title,
              sub: 'Project',
              cells: [u.for, when],
              mobileSub: [u.for, when].join(' · '),
              status: OWNER_STAGE_LABEL[u.job.stage],
              pill: <StatusPill label={OWNER_STAGE_LABEL[u.job.stage]} tone="info" />,
              onClick: () => setRecord({ view: { kind: 'project', job: u.job, for: u.for }, itemId: items.find((i) => i.name.toLowerCase() === (u.job.item || '').toLowerCase())?.id }),
            };
          }
          if (u.kind === 'material')
            return {
              key: u.key,
              icon: <TaskIcon kind={u.icon} />,
              title: u.title,
              sub: 'Upkeep',
              cells: [u.for, u.when],
              mobileSub: [u.for, u.when].join(' · '),
              status: u.tag,
              pill: <StatusPill label={u.tag} tone={u.overdue ? 'danger' : 'info'} />,
              onClick: () => setRecord({ view: { kind: 'task', title: u.title, when: u.when, tag: u.tag, for: u.for, taskId: u.taskId } }),
            };
          const taskId = u.taskId ?? planTaskId(u.item.name, u.title);
          return {
            key: u.key,
            icon: <Icon name="tasks" size={24} />,
            title: u.title,
            // A booked pro visit isn't upkeep from the plan
            sub: taskId ? 'Upkeep' : 'Booked visit',
            cells: [u.for, u.when],
            mobileSub: [u.for, u.when].join(' · '),
            status: u.tag,
            pill: <StatusPill label={u.tag} tone={u.tag === 'Overdue' ? 'danger' : 'info'} />,
            // Review change: opens its details in a pop-up (was the task page, or the appliance for a booked visit)
            onClick: () => setRecord({ view: { kind: 'task', title: u.title, when: u.when, tag: u.tag, for: u.for, taskId, search: `&item=${u.item.id}` }, itemId: u.item.id }),
          };
        }),
      )
    ),
  );
  const historySection = section(
    'history',
    'History',
    done.length || null,
    null,
    done.length === 0 ? (
      <StateBlock title="Nothing logged in this room yet" body={`Projects, upkeep and check-ups done on your ${name.toLowerCase()}'s appliances show up here.`} />
    ) : (
      rows(
        'history',
        ['What', 'For', 'Done by', 'Cost', 'Type'],
        done.map((h) => ({
          key: h.key,
          icon: h.kind === 'Project' ? <TaskIcon kind="wrench" /> : <Icon name={h.kind === 'Task' ? 'tasks' : 'visibility'} size={24} />,
          title: h.title,
          sub: h.note ? `${h.date} · ${h.note}` : h.date,
          cells: [h.for, h.by, h.cost ?? '—'],
          mobileSub: [h.date, h.for, h.cost].filter(Boolean).join(' · '),
          status: h.kind,
          pill: <StatusPill label={h.kind} tone={HISTORY_TONE[h.kind]} />,
          // It opens its appliance's pop-up on History, where it's logged
          onClick: () => setRecord({ view: { kind: 'history', entry: h, for: h.for, itemId: h.itemId }, itemId: h.itemId }),
        })),
      )
    ),
  );
  const documentDialog = docView && (
    <DocumentDialog
      doc={docView.doc}
      siblings={docs.map((d) => roomDocView(d).doc)}
      onGo={(v) => {
        const d = docs.find((x) => roomDocView(x).doc.id === v.id);
        if (d) setDocView(roomDocView(d));
      }}
      onClose={() => setDocView(null)}
      onOpenAppliance={
        docView.itemId
          ? () => {
              const saved = docView;
              setDocView(null);
              openItem(docView.itemId!, 'documents');
              setItemBack({ label: saved.doc.title, onClick: () => setDocView(saved) });
            }
          : undefined
      }
    />
  );
  const recordDialog = record && (
    <RecordDialog
      record={record.view}
      onClose={() => setRecord(null)}
      onOpenAppliance={
        record.itemId
          ? () => {
              const saved = record;
              const v = saved.view;
              setRecord(null);
              openItem(saved.itemId!, v.kind === 'history' ? 'history' : 'upcoming');
              setItemBack({ label: v.kind === 'project' ? v.job.title : v.kind === 'history' ? v.entry.title : v.title, onClick: () => setRecord(saved) });
            }
          : undefined
      }
    />
  );
  const undoRow = <UndoRow note={note} top={top} onUndo={undo} />;
  // Review change: no line under the room's name (its level, appliances, documents and projects): the tabs show all of it
  // Review change: each tab's list sits in a card on the phone too, now that the tab panel behind is plain (like Details)
  const panel = (body: ReactNode) => <Card>{body}</Card>;
  const tabs = room && (
    <PageTabs
      label="Room sections"
      tabs={[
        // Review change: Materials is its own cards (like My Home's Details), not one card
        // Review change: Details (was Materials): the room's name and size, then its materials
        { id: 'details', label: 'Details', content: materials },
        { id: 'appliances', label: 'Appliances', count: items.length, content: panel(appliances) },
        // Review change: Upcoming and History (were Projects, after Documents), then Documents: Materials, Appliances,
        // Upcoming, History, Documents, the same order of ideas as the property's tabs and an appliance's pop-up
        { id: 'upcoming', label: 'Upcoming', count: upcoming.length, content: panel(upcomingSection) },
        { id: 'history', label: 'History', count: done.length, content: panel(historySection) },
        { id: 'documents', label: 'Documents', count: docs.length, content: panel(documents) },
      ]}
    />
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: name, onBack: backToRooms, action: room ? editRoom : undefined }}
        tab="house"
        className="hc-c64"
      >
        {room ? (
          <div className="hc-c64-content">
            {tabs}
            {undoRow}
          </div>
        ) : (
          noRoom
        )}
        {dialogs}
        {itemDialog}
        {recordDialog}
        {documentDialog}
        {docBulk.dialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="house" className="hc-c64">
      <div className="hc-web">
        {/* Review change: Properties / <property> / Rooms / <room> (was My Home / Rooms / <room>, and before that Dashboard / Rooms and
            materials / <room>) */}
        <ConsoleBreadcrumb parent="Properties" parentTo={propertiesPath()} trail={[{ label: propName, to: homeTab('property') }, { label: 'Rooms', to: homeTab('rooms') }]} current={name} />
        {room ? (
          <>
            <header className="hc-c64-web__head">
              <div>
                <div className="hc-c64-title">
                  <h1 className="hc-h2">{name}</h1>
                  {editRoom}
                </div>
              </div>
            </header>
            {tabs}
            {undoRow}
          </>
        ) : (
          noRoom
        )}
      </div>
      {dialogs}
      {itemDialog}
      {recordDialog}
      {documentDialog}
        {docBulk.dialog}
    </WebShell>
  );
}
