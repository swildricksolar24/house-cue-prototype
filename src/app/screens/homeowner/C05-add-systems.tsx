import { useState } from 'react';
import { onActivateKey } from '../../shells/DialogClose';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { homeItems, itemAge, itemPlaces, itemRooms, type HomeItem } from '../../data/sample';
import { TaskIcon } from './_task-icon';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { requestSetupSave, useSetupFlow } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { plural } from '../../format';
import './C40-my-jobs.css';
import './C05-add-systems.css';

/** Review change: the Your home card on Home, the middle crumb on the way to Systems and appliances (links back to Home) */
const YOUR_HOME = { label: 'Your home', to: screenPath('C08') };

const CATEGORIES = ['Water heater', 'AC / heat pump', 'Pool pump', 'Other'];
// Review change: the web "Care Library" dropdown lists more household appliances (the mobile chips keep the four
// quick picks above)
const LIBRARY_CATEGORIES = [
  'Water heater',
  'AC / heat pump',
  'Furnace',
  'Evaporative cooler',
  'Pool pump',
  'Refrigerator',
  'Freezer',
  'Dishwasher',
  'Range / oven',
  'Cooktop',
  'Microwave',
  'Range hood',
  'Garbage disposal',
  'Washer',
  'Dryer',
  'Water softener',
  'Water filtration',
  'Garage door opener',
  'Ceiling fan',
  'Smoke / CO alarm',
  'Other',
];
// Review change: brands across the appliance list (A–Z, Other last); Northline is the sample water heater's brand
const BRANDS = [
  'A. O. Smith',
  'Bosch',
  'Bradford White',
  'Carrier',
  'Chamberlain',
  'Culligan',
  'Frigidaire',
  'GE Appliances',
  'Goodman',
  'Hayward',
  'Hunter',
  'KitchenAid',
  'Lennox',
  'LG',
  'LiftMaster',
  'Maytag',
  'Northline',
  'Pentair',
  'Rheem',
  'Samsung',
  'Trane',
  'Whirlpool',
  'Other',
];
const ROOMS = ['Garage', 'Kitchen', 'Living room', 'Primary bedroom', 'Hall bath'];
const PLAN_NOTE = 'Free plan: 7 of 10 items used in this home.';

// Review change: options show just the room, no "Room:" prefix (web form and the mobile review step)
const roomOptions = ROOMS.map((r) => ({ value: r, label: r }));

/**
 * C05 Add systems and label scan — Figma mobile 215:12472 (batch 210:3867, review state 10:1176),
 * web 215:15334 (batch 210:3868). J1 Onboarding step 12.
 * Mobile has two steps in local state: scan (camera) → review (label read).
 * Review change: in the setup flow (from the C08 checklist) "Save item" runs the setup step's Save and moves on to the next
 * setup step instead of the next onboarding step. On mobile the camera and details screens show their own buttons (Take
 * photo / Type it in instead, Save item / Retake photo) in the content there, since the setup bar takes the bottom.
 */
export default function AddSystems(_: ScreenProps) {
  const { fromSetup } = useSetupFlow();
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const [stage, setStage] = useState<'scan' | 'review'>('scan');
  const [category, setCategory] = useState('Water heater');
  const [room, setRoom] = useState('Garage');
  // Review change: opened from Home's Your home card (?view=items) this screen is "Systems and appliances": the home's
  // items first (each opens C23 System detail), and Add an item opens the form below; Save item or Cancel come back to
  // the list. In the setup flow and the onboarding journey it stays the add form.
  const listView = !fromSetup && params.get('view') === 'items';
  const [adding, setAdding] = useState(false);
  const backToList = () => {
    setAdding(false);
    setStage('scan');
  };
  const saveItem = fromSetup ? requestSetupSave : adding ? backToList : flow.goNext;
  // Review change: the items are grouped by room, one card each (the rooms from Rooms and materials that have items, then
  // Outside and Whole home); was one list with room filter buttons. An item in more than one room (the ceiling fans) is
  // in each room's card.
  const groups = itemPlaces
    .map((place) => ({ place, items: homeItems.filter((i) => itemRooms(i).includes(place)) }))
    .filter((g) => g.items.length > 0)
    // Review change: rooms in alphabetical order
    .sort((x, y) => x.place.localeCompare(y.place));
  const openItem = (id: string) => flow.go('C23', `?item=${id}&from=items`);
  const icon = (i: HomeItem) => (
    <span className="hc-c40-job-icon" aria-hidden>
      <TaskIcon kind={i.icon} />
    </span>
  );
  const groupHead = (g: (typeof groups)[number]) => (
    <header className="hc-c05-room__head">
      <h2 className="hc-large-bold">{g.place}</h2>
      <span className="hc-small hc-muted">
        {plural(g.items.length, 'item')}
      </span>
    </header>
  );

  if (listView && !adding) {
    if (device === 'mobile') {
      return (
        <MobileShell
          header={{ title: 'Systems and appliances' }}
          tab="home"
          bottom={<BottomActions primaryLabel="Add an item" onPrimary={() => setAdding(true)} />}
        >
          {groups.map((g) => (
            <section key={g.place} className="hc-c05-room hc-c05-room--mobile">
              {groupHead(g)}
              {/* The Jobs rows: icon, name, place and year under it, status pill on the right */}
              <div className="hc-c40-tenant-list">
                {g.items.map((i) => (
                  <div key={i.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => openItem(i.id)} role="button" tabIndex={0}>
                    {icon(i)}
                    <div className="hc-c40-tenant-row__text">
                      <p className="hc-medium-semibold">{i.name}</p>
                      <p className="hc-small hc-muted">
                        {i.where} · {i.installed}
                      </p>
                    </div>
                    <StatusPill label={i.status} tone={i.tone} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </MobileShell>
      );
    }
    return (
      <WebShell nav="home">
        <div className="hc-web">
          {/* Review change: the breadcrumb goes through Home's Your home card: Home / Your home / Systems and appliances
              (was the automatic Home / Systems and appliances) */}
          <div className="hc-c05-web__title">
            <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C08')} trail={[YOUR_HOME]} current="Systems and appliances" />
            <header className="hc-c05-web__head">
              <h1 className="hc-h2">Systems and appliances</h1>
              <Button onClick={() => setAdding(true)}>Add an item</Button>
            </header>
          </div>
          {/* One card per room, each with the Jobs table format (C40-my-jobs.css): Item (icon, name, model under it) ·
              Where · Installed · Status; fixed column widths so the columns line up from card to card */}
          {groups.map((g) => (
            <Card key={g.place} className="hc-c05-room" padding="large" gap={3}>
              {groupHead(g)}
              <div className="hc-c40-table-wrap hc-c40-table-wrap--flush">
                <table className="hc-c40-table hc-c40-table--tenant hc-c05-items-table">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Where</th>
                      <th scope="col">Installed</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((i) => (
                      <tr key={i.id} className="hc-c40-row--link" onClick={() => openItem(i.id)} onKeyDown={onActivateKey(() => openItem(i.id))} tabIndex={0}>
                        <th scope="row">
                          <div className="hc-c40-job-cell">
                            {icon(i)}
                            <div className="hc-c40-job">
                              <span>{i.name}</span>
                              <span className="hc-small hc-muted">{i.model}</span>
                            </div>
                          </div>
                        </th>
                        <td>{i.where}</td>
                        <td>{itemAge(i)}</td>
                        <td>
                          <StatusPill label={i.status} tone={i.tone} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      </WebShell>
    );
  }

  if (device === 'mobile') {
    if (stage === 'review') {
      return (
        <MobileShell
          header={{ title: 'Check the details', onBack: () => setStage('scan') }}
          bottom={<BottomActions primaryLabel="Save item" onPrimary={saveItem} secondaryLabel="Retake photo" onSecondary={() => setStage('scan')} />}
        >
          <Banner tone="success" title="Label read">
            Matched to a 50-gallon gas water heater in the Care Library.
          </Banner>
          <div>
            <DetailRow label="Brand · high confidence" value="Northline" actionDisabled />
            <DetailRow label="Model · high confidence" value="NL-50G-T2" actionDisabled />
            <DetailRow label="Serial · please check" value="Q1018 4512 3" actionDisabled />
            <DetailRow label="Made · from serial" value="October 2018" actionDisabled />
          </div>
          <Select label="Room" hideLabel placeholder="" options={roomOptions} value={room} onValueChange={setRoom} />
          <p className="hc-small hc-muted">{PLAN_NOTE}</p>
          {/* Review change: in the setup flow its Cancel / Save bar replaces the bottom actions, so they sit here instead */}
          {fromSetup && (
            <div className="hc-c05-inline-actions">
              <Button fullWidth onClick={requestSetupSave}>
                Save item
              </Button>
              <Button variant="tertiary" fullWidth onClick={() => setStage('scan')}>
                Retake photo
              </Button>
            </div>
          )}
        </MobileShell>
      );
    }

    return (
      <MobileShell
        header={adding ? { title: 'Add an item', onBack: backToList } : { title: 'Add an item' }}
        bottom={
          <BottomActions
            primaryLabel="Take photo"
            onPrimary={() => setStage('review')}
            secondaryLabel="Type it in instead"
            onSecondary={() => setStage('review')}
          />
        }
      >
        <ImagePlaceholder label="Camera view: frame guide over the water heater rating plate" height={380} />
        <p className="hc-medium hc-muted hc-c05-center">
          Line up the rating plate inside the frame. We’ll read the brand, model and serial.
        </p>
        <ChipGroup role="radiogroup" aria-label="Item type">
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              role="radio"
              aria-checked={category === c}
              selected={category === c}
              onClick={() => setCategory(c)}
            >
              {c}
            </Chip>
          ))}
        </ChipGroup>
        {/* Review change: in the setup flow its Cancel / Save bar replaces the bottom actions, so they sit here instead */}
        {fromSetup && (
          <div className="hc-c05-inline-actions">
            <Button fullWidth onClick={() => setStage('review')}>
              Take photo
            </Button>
            <Button variant="tertiary" fullWidth onClick={() => setStage('review')}>
              Type it in instead
            </Button>
          </div>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        {/* Review change: opened from Systems and appliances the breadcrumb shows the way back through it
            (Home / Your home / Systems and appliances / Add an item); elsewhere it's the automatic Home / Add an item */}
        <div className="hc-c05-web__title">
          {adding && (
            <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C08')} trail={[YOUR_HOME, { label: 'Systems and appliances', onClick: backToList }]} current="Add an item" />
          )}
          <h1 className="hc-h2">Add an item</h1>
        </div>
        {/* Review change: one column. The Care Library form first, the label photo upload under it (so the "Or" moved to
            the upload card's title), then the actions outside the cards at the right: Save item (and Cancel when opened
            from Systems and appliances). In the setup flow Save item does the step's Save (checks the fields, marks it
            done, next step); from the list it goes back to the list. */}
        <Card className="hc-c05-card" padding="large" gap={3}>
          <h2 className="hc-large-bold">Pick from the Care Library</h2>
          {/* Review change: Room comes first; every dropdown in this form shows its label (Room, Category, Brand) */}
          <Select label="Room" placeholder="" options={roomOptions} value={room} onValueChange={setRoom} />
          <Select
            label="Category"
            placeholder=""
            // Review change: options show just the category ("Water heater"), no "Category:" prefix
            options={LIBRARY_CATEGORIES.map((c) => ({ value: c, label: c }))}
            value={category}
            onValueChange={setCategory}
          />
          <Select
            label="Brand"
            placeholder=""
            // Review change: options show just the brand, no "Brand:" prefix, and cover more appliance makers
            options={BRANDS.map((b) => ({ value: b, label: b }))}
            defaultValue="Northline"
          />
          <Input label="Model number" defaultValue="NL-50G-T2" />
          <Input label="Serial number (optional)" defaultValue="Q1018 4512 3" />
        </Card>
        <Card className="hc-c05-card" padding="large" gap={3}>
          <h2 className="hc-large-bold">Or upload a label photo</h2>
          <ImagePlaceholder label="Drop a photo of the rating plate here, or browse" height={240} />
          <p className="hc-small hc-muted">JPG, PNG or HEIC, up to 20 MB. We read brand, model and serial.</p>
        </Card>
        <div className="hc-c05-web__actions">
          {adding && (
            <Button variant="secondary" onClick={backToList}>
              Cancel
            </Button>
          )}
          <Button onClick={saveItem}>Save item</Button>
        </div>
        <p className="hc-small hc-muted">{PLAN_NOTE}</p>
      </div>
    </WebShell>
  );
}
