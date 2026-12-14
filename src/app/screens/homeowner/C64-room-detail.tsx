import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useSearchParams } from 'react-router-dom';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { onActivateKey } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { plural } from '../../format';
import { TaskIcon } from './_task-icon';
import { itemsInRoom, loadRooms, SAMPLE_ROOMS } from './_rooms';
import './C40-my-jobs.css';
import './C64-room-detail.css';

/* The sample kitchen's size and materials (the demo homeowner's Kitchen); other rooms show their floor */
const SIZE = '12 × 14 ft';

const WALLS = { label: 'Walls', value: 'Swiss Coffee · eggshell' };
const COUNTERS = { label: 'Countertops', value: 'Quartz · 2019' };
const CABINETS = { label: 'Cabinets', value: 'Shaker, painted' };

function KeyValues({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="hc-c64-kv">
      {rows.map((r) => (
        <div key={r.label} className="hc-c64-kv__row">
          <dt className="hc-medium hc-muted">{r.label}</dt>
          <dd className="hc-medium-semibold">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * C64 Room detail — Figma mobile 215:12712 (batch 211:38896), web 215:15651 (batch 211:38897). J1 Onboarding step 14.
 * Review change: the room tapped on Rooms and materials (?room=<id>, from _rooms.ts), not always the Kitchen, and its
 * items: the home's systems and appliances in that room (itemsInRoom), each opening its item page (C23, which goes back
 * here). With none, "No items in this room yet" and Add an item (the Systems and appliances form, this room chosen).
 * Without ?room= (the journey step) it's the first room.
 */
export default function RoomDetail(_: ScreenProps) {
  // Review change: the home you're in (a new homeowner's own address), not the demo's 2218 W Palm Ln
  const currentHome = useCurrentHome().home;
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  const rooms = loadRooms(fresh);
  const room = rooms.find((r) => r.id === params.get('room')) ?? rooms[0] ?? (fresh ? null : SAMPLE_ROOMS[0]);
  const items = room ? itemsInRoom(room.name, fresh) : [];
  // The sample kitchen keeps its full materials; any other room shows the floor it was added with
  const sampleKitchen = !fresh && room?.id === 'kitchen';
  const floor = { label: 'Floor', value: sampleKitchen ? 'Porcelain tile 12×24 · 2019' : room?.floor || 'Not added' };
  const materials = sampleKitchen ? [floor, WALLS, COUNTERS, CABINETS] : [floor];
  const name = room?.name ?? 'Room';
  const openItem = (id: string) => flow.go('C23', `?item=${id}&from=room&room=${room?.id ?? ''}`);
  // Saving or cancelling it comes back here (&back=<room id>)
  const addItem = () => flow.go('C05', `?view=items&add=1&room=${encodeURIComponent(name)}&back=${room?.id ?? ''}`);

  const noRoom = (
    <StateBlock title="No rooms yet" body="Add rooms to track materials and finishes." actionLabel="Add a room" onAction={() => flow.go('C63')} />
  );
  const itemList =
    items.length === 0 ? (
      <StateBlock title="No items in this room yet" body={`Add the systems and appliances in your ${name.toLowerCase()} to track their care.`} actionLabel="Add an item" onAction={addItem} />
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
              <p className="hc-small hc-muted">
                {i.installed ? `${i.model} · ${i.installed}` : i.model}
              </p>
            </div>
            <StatusPill label={i.status} tone={i.tone} />
          </div>
        ))}
      </div>
    );
  const itemsHead = (
    <header className="hc-c64-items__head">
      <h2 className={device === 'mobile' ? 'hc-medium-semibold' : 'hc-large-bold'}>Items in this room</h2>
      {items.length > 0 && <span className="hc-small hc-muted">{plural(items.length, 'item')}</span>}
    </header>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: name, onBack: () => flow.go('C63') }}
        bottom={room ? <BottomActions primaryLabel="Add contents" onPrimary={flow.goNext} /> : undefined}
      >
        {room ? (
          <div className="hc-c64-content">
            <KeyValues rows={sampleKitchen ? [{ label: 'Size', value: SIZE }, ...materials] : materials} />
            {itemsHead}
            {itemList}
          </div>
        ) : (
          noRoom
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        {/* Review change: Dashboard / Rooms and materials / <room>, like an item's page (Dashboard / Systems and appliances /
            <item>); it was Dashboard / Kitchen */}
        <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C08')} trail={[{ label: 'Rooms and materials', to: screenPath('C63') }]} current={name} />
        {room ? (
          <>
            <header className="hc-c64-web__head">
              <div>
                <h1 className="hc-h2">{name}</h1>
                <p className="hc-medium hc-muted">
                  {currentHome.address}
                  {sampleKitchen && ` · ${SIZE}`}
                </p>
              </div>
              <Button onClick={flow.goNext}>Add contents</Button>
            </header>
            <div className="hc-web__cols">
              <Card className="hc-c64-card">
                <h2 className="hc-large-bold">Materials</h2>
                <KeyValues rows={sampleKitchen ? [...materials, { label: 'Ceiling', value: 'Flat white' }, { label: 'Windows', value: 'Dual-pane vinyl' }] : materials} />
                {sampleKitchen && <p className="hc-small hc-muted">Paint codes are saved for touch-ups and quotes.</p>}
              </Card>
              <Card className="hc-c64-card">
                {itemsHead}
                {itemList}
              </Card>
            </div>
          </>
        ) : (
          noRoom
        )}
      </div>
    </WebShell>
  );
}
