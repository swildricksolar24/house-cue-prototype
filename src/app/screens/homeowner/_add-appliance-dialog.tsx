import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import type { HomeItem } from '../../data/sample';
import { logActivity } from '../../prototype/activityLog';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FormDialog } from '../../shells/EditDialog';
import { BRANDS, categoriesFor, LIBRARY_CATEGORIES } from './_appliance-options';
import { addItem } from './_items';
import { loadRooms } from './_rooms';
import './_add-appliance-dialog.css';

/**
 * Review change: what the agent reads off an appliance's label or serial plate (the prototype's fixed reads, one per
 * kind); the first kind the room offers that has one is used
 */
const LABEL_READS: Record<string, { brand: string; model: string; serial: string }> = {
  Refrigerator: { brand: 'Samsung', model: 'RF28R7351SG', serial: '0B4N4BBR600123' },
  Dishwasher: { brand: 'Bosch', model: 'SHPM88Z75N', serial: 'FD9905-012345' },
  'Water Heater': { brand: 'Rheem', model: 'XE50T10HD50U1', serial: 'Q141904567' },
  Washer: { brand: 'LG', model: 'WM4000HWA', serial: '305KWRT2C123' },
  'Garage Door Opener': { brand: 'LiftMaster', model: '87504-267', serial: 'LM2207114588' },
  'AC / Heat Pump': { brand: 'Trane', model: '4TWR4036H1000A', serial: '21354KH5AF' },
  Furnace: { brand: 'Carrier', model: '59SC5A060E17', serial: '2419A55021' },
  'Pool Pump': { brand: 'Pentair', model: '342001', serial: '19044-0236' },
  'Ceiling Fan': { brand: 'Hunter', model: '59301', serial: 'HF2104-0098' },
};

type Values = Record<string, string>;
const EMPTY: Values = { room: '', type: '', name: '', brand: '', model: '', serial: '' };

/**
 * Review change: Add Appliance as a pop-up over the page you're on (a room's Appliances tab, My Home's Appliances tab),
 * so adding one doesn't take you away. From a room the room is set and the types are the ones common there; elsewhere
 * the whole Care Library list is offered, and Room is optional and last (no room: Whole home). The item is kept like one from the Systems and
 * appliances form (_items.ts addItem).
 * Review change: Scan the Label at the top: a photo of the serial plate or label (taken on the phone, chosen on the web)
 * and the agent fills in the appliance, brand, model and serial for you to check before adding.
 */
export function AddApplianceDialog({ room, onSaved, onCancel }: { room?: string; onSaved: (item: HomeItem) => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const { device } = usePrototype();
  const rooms = [...new Set(loadRooms(fresh).map((r) => r.name).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const types = room ? categoriesFor(room) : LIBRARY_CATEGORIES;
  const [values, setValues] = useState<Values>(EMPTY);
  // The form starts again with the values read from the label (its fields keep their own drafts)
  const [version, setVersion] = useState(0);
  const [scan, setScan] = useState<'idle' | 'reading' | 'done'>('idle');
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const read = () => {
    setScan('reading');
    timer.current = window.setTimeout(() => {
      const type = types.find((t) => LABEL_READS[t]) ?? 'Refrigerator';
      const found = LABEL_READS[type] ?? LABEL_READS.Refrigerator;
      setValues({ ...EMPTY, type: types.includes(type) ? type : '', ...found, brand: BRANDS.includes(found.brand) ? found.brand : '' });
      setVersion((v) => v + 1);
      setScan('done');
    }, 1200);
  };
  // The phone takes the photo; the web picks one (the prototype doesn't look at it)
  const takePhoto = () => (device === 'mobile' ? read() : fileRef.current?.click());

  const scanBox = (
    <div className="hc-add-scan">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          if (e.target.files?.length) read();
          e.target.value = '';
        }}
      />
      {scan === 'done' ? (
        <p className="hc-small hc-add-scan__text" role="status">
          <Icon name="check" size={16} /> Filled in from the label. Check the details before you add it.
        </p>
      ) : (
        <p className="hc-small hc-muted hc-add-scan__text">Take a photo of the serial number or label on the appliance and we’ll fill in the details.</p>
      )}
      <Button variant="secondary" size="small" onClick={takePhoto} disabled={scan === 'reading'}>
        {scan === 'reading' ? 'Reading Label…' : scan === 'done' ? 'Scan Again' : 'Scan the Label'}
      </Button>
    </div>
  );

  return (
    <FormDialog
      key={version}
      title={room ? `Add Appliance to ${room}` : 'Add Appliance'}
      submitLabel="Add Appliance"
      fields={[
        { key: 'type', label: 'Appliance', field: { kind: 'select', options: types }, otherField: false },
        { key: 'name', label: 'Appliance Name', field: { kind: 'text', placeholder: 'e.g. Wine fridge' }, showIf: (v) => v.type === 'Other' },
        { key: 'brand', label: 'Brand', field: { kind: 'select', options: BRANDS } },
        { key: 'model', label: 'Model', field: { kind: 'text', placeholder: 'e.g. NL-50G-T2' } },
        { key: 'serial', label: 'Serial', field: { kind: 'text', placeholder: 'On the label' }, optional: true },
        // Review change: Room isn't needed, so it's optional and at the end
        ...(room || rooms.length === 0 ? [] : [{ key: 'room', label: 'Room', field: { kind: 'select' as const, options: rooms }, optional: true }]),
      ]}
      values={values}
      busy={scan === 'reading'}
      onSave={(v) => {
        const where = room ?? v.room ?? '';
        const name = v.type === 'Other' ? v.name.trim() : v.type;
        const item = addItem(fresh, { name, brand: v.brand, model: v.model.trim(), serial: v.serial, room: where });
        logActivity({ category: 'home', title: `Added ${name}`, detail: where || 'Whole home' });
        onSaved(item);
      }}
      onCancel={onCancel}
    >
      {scanBox}
    </FormDialog>
  );
}
