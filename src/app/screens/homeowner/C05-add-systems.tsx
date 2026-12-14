import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { onActivateKey } from '../../shells/DialogClose';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { itemAge, type HomeItem } from '../../data/sample';
import { addItem, homeItemsFor, loadAddedItems, placesOf } from './_items';
import { TaskIcon } from './_task-icon';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useBlankForm, useNewUser } from '../../prototype/newUser';
import { loadRooms } from './_rooms';
import { useDemoActions } from '../../prototype/DemoTools';
import { MobileShell } from '../../shells/MobileShell';
import { requestSetupSave, SETUP_SAVED_EVENT, useSetupFlow } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { plural } from '../../format';
import './C40-my-jobs.css';
import './C05-add-systems.css';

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
/**
 * Review change: the Category list follows the room picked: the items common there (A–Z, then Other). Matched on words in
 * the room's name, so "Hall bath" and "Half bath" are bathrooms; a room that matches none (e.g. Sunroom) gets the whole
 * Care Library list. Some kinds are new to the list (Toilet, Bath exhaust fan, Sump pump, …).
 */
const ROOM_CATEGORIES: [RegExp, string[]][] = [
  [/kitchen/, ['Refrigerator', 'Freezer', 'Dishwasher', 'Range / oven', 'Cooktop', 'Microwave', 'Range hood', 'Garbage disposal', 'Water filtration', 'Sink and faucet', 'Smoke / CO alarm']],
  [/bath/, ['Toilet', 'Sink and faucet', 'Shower / tub', 'Bath exhaust fan', 'Water heater']],
  [/laundry/, ['Washer', 'Dryer', 'Water heater', 'Water softener', 'Utility sink']],
  [/garage/, ['Water heater', 'Washer', 'Dryer', 'Garage door opener', 'Water softener', 'Water filtration', 'Furnace', 'Freezer', 'Refrigerator']],
  [/basement/, ['Furnace', 'Water heater', 'Water softener', 'Water filtration', 'Sump pump', 'Washer', 'Dryer', 'Freezer']],
  [/attic/, ['Furnace', 'AC / heat pump', 'Attic fan', 'Smoke / CO alarm']],
  [/patio|yard|outside|pool|deck/, ['Pool pump', 'AC / heat pump', 'Evaporative cooler', 'Irrigation controller', 'Outdoor lighting', 'Grill']],
  [/bed|living|family|dining|office|den|hall|entry/, ['Ceiling fan', 'Smoke / CO alarm', 'Thermostat', 'Fireplace', 'AC / heat pump', 'Evaporative cooler']],
];
const categoriesFor = (room: string): string[] => {
  const hit = ROOM_CATEGORIES.find(([re]) => re.test(room.toLowerCase()));
  return hit ? [...[...hit[1]].sort((a, b) => a.localeCompare(b)), 'Other'] : LIBRARY_CATEGORIES;
};
/** The phone's quick picks: the room's first three common items, then Other (was always Water heater, AC, Pool pump) */
const quickPicksFor = (room: string): string[] => {
  const hit = ROOM_CATEGORIES.find(([re]) => re.test(room.toLowerCase()));
  return hit ? [...hit[1].slice(0, 3), 'Other'] : CATEGORIES;
};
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
// Review change: a new user has no items in their home yet (0 of 10, the sample home 7 of 10), plus the items added
const planNoteFor = (used: number) => `Free plan: ${used} of 10 items used in this home.`;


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
  // Review change: the form starts blank for everyone (no category, room or brand chosen, empty model and serial); the
  // sample water heater is the helper menu's Homeowner Demo fill-in
  const [category, setCategory] = useState('');
  // Review change: Add an item on a Room detail opens the form with that room chosen (?add=1&room=<name>)
  const [room, setRoom] = useState(() => params.get('room') ?? '');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serial, setSerial] = useState('');
  // Review change: an Upload a photo button for the label photo (web: under the drop area, which then shows the photo;
  // phone: under the camera view, then Check the details). Nothing is read from it in the prototype.
  const photoInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ name: string; url: string } | null>(null);
  const pickPhoto = () => photoInput.current?.click();
  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto({ name: file.name, url: URL.createObjectURL(file) });
    if (device === 'mobile') setStage('review');
  };
  const photoField = (
    <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/heic,image/*" hidden onChange={onPhoto} aria-label="Label photo" />
  );
  // A new user has no items yet (the list and the plan count), demo users keep theirs
  const blank = useBlankForm();
  // Review change: the Room dropdown lists the home's own rooms from Rooms and materials (_rooms.ts: the new homeowner's
  // added rooms, or the sample home's rooms as edited), A–Z; it was a fixed list of five. With no rooms yet it says so
  // and links to Rooms and materials. Options show just the room, no "Room:" prefix.
  const freshOwner = useNewUser() === 'homeowner';
  const homeRooms = loadRooms(freshOwner)
    .map((r) => r.name)
    .filter((name, i, all) => name && all.indexOf(name) === i)
    .sort((a, b) => a.localeCompare(b));
  const roomOptions = homeRooms.map((r) => ({ value: r, label: r }));
  const noRooms = homeRooms.length === 0;
  const roomPlaceholder = noRooms ? 'No rooms yet' : 'Choose a room';
  const roomHelper = noRooms ? (
    <>
      Add your rooms first on{' '}
      <a className="hc-link" href={screenPath('C63')} onClick={(e) => { e.preventDefault(); flow.go('C63'); }}>
        Rooms and materials
      </a>
      .
    </>
  ) : undefined;
  const planNote = planNoteFor((blank ? 0 : 7) + loadAddedItems(freshOwner).length);
  // Review change: opened from Home's Your home card (?view=items) this screen is "Systems and appliances": the home's
  // items first (each opens C23 System detail), and Add an item opens the form below; Save item or Cancel come back to
  // the list. In the setup flow and the onboarding journey it stays the add form.
  const listView = !fromSetup && params.get('view') === 'items';
  const [adding, setAdding] = useState(() => params.get('add') === '1');
  // Review change: Add an item on a Room detail comes back to that room (?back=<room id>) after Save item or Cancel
  const backRoom = params.get('back');
  const backToList = () => {
    setCategory('');
    setRoom('');
    setBrand('');
    setModel('');
    setSerial('');
    setPhoto(null);
    setStage('scan');
    if (backRoom) return flow.go('C64', `?room=${backRoom}`);
    setAdding(false);
  };
  // Review change: Save item keeps the item (_items.ts), so it shows on Systems and appliances, in its room, on the
  // Dashboard and on its own page. The web form saves what was picked (a category is needed: Save item waits for it
  // when adding from the list); the phone saves what the label read showed (Northline NL-50G-T2, made 2018) as the
  // category picked on the camera step, or a water heater. In the setup flow it's kept only when the step's Save
  // passes its checks (every field filled), so a failed Save doesn't add it twice.
  const entry =
    device === 'mobile'
      ? { name: category && category !== 'Other' ? category : 'Water heater', brand: 'Northline', model: 'NL-50G-T2', serial: 'Q1018 4512 3', room, installed: 2018 }
      : { name: category, brand, model: model.trim(), serial, room };
  const complete = (device === 'mobile' || (!!category && !!brand && !!model.trim())) && (!!room || noRooms);
  // In the setup flow the item is kept when the step's Save passes its checks (Save item or the bar's Save)
  const keepRef = useRef<() => void>(() => {});
  keepRef.current = () => {
    if (fromSetup && complete) addItem(freshOwner, entry);
  };
  useEffect(() => {
    const onSaved = () => keepRef.current();
    window.addEventListener(SETUP_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(SETUP_SAVED_EVENT, onSaved);
  }, []);
  // Review change: a stepped form: Room first, then Category, then Brand, then Model and Serial; each is greyed out
  // (with "Choose a … first" under it) until the one before it is chosen. With no rooms yet it starts at Category. In
  // the setup flow a greyed-out field still counts as missing (data-setup-required). Phone: Room comes before the item
  // type chips, which wait for it.
  const roomDone = !!room || noRooms;
  const roomCategories = categoriesFor(room);
  const quickPicks = quickPicksFor(room);
  // A new room keeps the category if it's common there too, else clears it
  const pickRoom = (r: string) => {
    setRoom(r);
    if (category && !categoriesFor(r).includes(category) && !quickPicksFor(r).includes(category)) setCategory('');
  };
  const brandOpen = roomDone && !!category;
  const modelOpen = brandOpen && !!brand;
  const saveItem = () => {
    if (fromSetup) return requestSetupSave();
    if (entry.name) addItem(freshOwner, entry);
    if (adding) backToList();
    else flow.goNext();
  };
  // Review change: the items are grouped by room, one card each (the rooms from Rooms and materials that have items, then
  // Outside and Whole home); was one list with room filter buttons. An item in more than one room (the ceiling fans) is
  // in each room's card.
  // Review change: a new user has no items yet, so the list shows its empty state
  // Review change: and the items added on Add an item (_items.ts)
  const listItems = blank && !freshOwner ? [] : homeItemsFor(freshOwner);
  const fillDemo = () => {
    setCategory('Water heater');
    // The sample's Garage if the home has one, else its first room
    setRoom(homeRooms.includes('Garage') ? 'Garage' : (homeRooms[0] ?? ''));
    setBrand('Northline');
    setModel('NL-50G-T2');
    setSerial('Q1018 4512 3');
  };
  useDemoActions(listView && !adding ? [] : [{ label: 'Homeowner Demo', onClick: fillDemo }]);
  // Review change: a room the homeowner added (e.g. Sunroom) gets its own card too
  const groups = [...new Set(listItems.flatMap(placesOf))]
    .map((place) => ({ place, items: listItems.filter((i) => placesOf(i).includes(place)) }))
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

  const noItems = (
    <StateBlock
      title="No items yet"
      body="Add your systems and appliances to track their care."
      actionLabel="Add an item"
      onAction={() => setAdding(true)}
    />
  );

  if (listView && !adding) {
    if (device === 'mobile') {
      return (
        <MobileShell
          header={{ title: 'Systems and appliances' }}
          tab="home"
          bottom={<BottomActions primaryLabel="Add an item" onPrimary={() => setAdding(true)} />}
        >
          {groups.length === 0 && noItems}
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
                        {i.installed ? `${i.where} · ${i.installed}` : i.where}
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
          <div className="hc-c05-web__title">
            {/* Review change: Dashboard / Systems and appliances, like Rooms and materials and the Your home card's other links
                (it was Dashboard / Your home / …, and Your home went back to the Dashboard too) */}
            <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C08')} current="Systems and appliances" />
            <header className="hc-c05-web__head">
              <h1 className="hc-h2">Systems and appliances</h1>
              <Button onClick={() => setAdding(true)}>Add an item</Button>
            </header>
          </div>
          {/* One card per room, each with the Jobs table format (C40-my-jobs.css): Item (icon, name, model under it) ·
              Where · Installed · Status; fixed column widths so the columns line up from card to card */}
          {groups.length === 0 && noItems}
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
          {/* Review change: the room starts unchosen for everyone */}
          <Select
            label="Room"
            hideLabel
            placeholder={roomPlaceholder}
            options={roomOptions}
            disabled={noRooms}
            helper={roomHelper}
            value={room}
            onValueChange={pickRoom}
          />
          <p className="hc-small hc-muted">{planNote}</p>
          {/* Review change: in the setup flow its Cancel / Save bar replaces the bottom actions, so they sit here instead */}
          {fromSetup && (
            <div className="hc-c05-inline-actions">
              <Button fullWidth onClick={saveItem}>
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
        <Button variant="secondary" fullWidth onClick={pickPhoto}>
          Upload a photo
        </Button>
        {photoField}
        {/* Review change: stepped, like web: the room first, then the item type */}
        <Select
          label="Room"
          placeholder={roomPlaceholder}
          options={roomOptions}
          disabled={noRooms}
          helper={roomHelper}
          value={room}
          onValueChange={pickRoom}
        />
        <ChipGroup role="radiogroup" aria-label="Item type">
          {quickPicks.map((c) => (
            <Chip
              key={c}
              role="radio"
              aria-checked={category === c}
              selected={category === c}
              disabled={!roomDone}
              onClick={() => setCategory(c)}
            >
              {c}
            </Chip>
          ))}
        </ChipGroup>
        {!roomDone && <p className="hc-small hc-muted">Choose a room first.</p>}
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
            (Dashboard / Systems and appliances / Add an item); elsewhere it's the automatic Home / Add an item */}
        <div className="hc-c05-web__title">
          {adding && (
            <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C08')} trail={[{ label: 'Systems and appliances', onClick: backToList }]} current="Add an item" />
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
          {/* Review change: the form starts blank for everyone: nothing chosen in the dropdowns, model and serial
              empty with the sample answers as placeholders (Homeowner Demo in the helper menu fills them in) */}
          <Select
            label="Room"
            placeholder={roomPlaceholder}
            options={roomOptions}
            disabled={noRooms}
            helper={roomHelper}
            value={room}
            onValueChange={pickRoom}
          />
          <Select
            label="Category"
            placeholder="Choose a category"
            disabled={!roomDone}
            helper={roomDone ? undefined : 'Choose a room first.'}
            data-setup-required
            // Review change: options show just the category ("Water heater"), no "Category:" prefix
            options={roomCategories.map((c) => ({ value: c, label: c }))}
            value={category}
            onValueChange={setCategory}
          />
          <Select
            label="Brand"
            placeholder="Choose a brand"
            disabled={!brandOpen}
            helper={brandOpen ? undefined : 'Choose a category first.'}
            data-setup-required
            // Review change: options show just the brand, no "Brand:" prefix, and cover more appliance makers
            options={BRANDS.map((b) => ({ value: b, label: b }))}
            value={brand}
            onValueChange={setBrand}
          />
          <Input
            label="Model number"
            placeholder="e.g. NL-50G-T2"
            value={model}
            onValueChange={setModel}
            disabled={!modelOpen}
            helper={modelOpen ? undefined : 'Choose a brand first.'}
            data-setup-required
          />
          <Input label="Serial number (optional)" placeholder="e.g. Q1018 4512 3" value={serial} onValueChange={setSerial} disabled={!modelOpen} />
        </Card>
        <Card className="hc-c05-card" padding="large" gap={3}>
          <h2 className="hc-large-bold">Or upload a label photo</h2>
          {photo ? (
            <img className="hc-c05-photo" src={photo.url} alt={`Label photo: ${photo.name}`} />
          ) : (
            <ImagePlaceholder label="A photo of the rating plate shows here" height={240} />
          )}
          <div className="hc-c05-photo__actions">
            <Button variant="secondary" onClick={pickPhoto}>
              {photo ? 'Choose another photo' : 'Upload a photo'}
            </Button>
            {photo && <span className="hc-small hc-muted">{photo.name}</span>}
          </div>
          {photoField}
          <p className="hc-small hc-muted">JPG, PNG or HEIC, up to 20 MB. We read brand, model and serial.</p>
        </Card>
        <div className="hc-c05-web__actions">
          {adding && (
            <Button variant="secondary" onClick={backToList}>
              Cancel
            </Button>
          )}
          <Button onClick={saveItem} disabled={adding && !category}>
            Save item
          </Button>
        </div>
        <p className="hc-small hc-muted">{planNote}</p>
      </div>
    </WebShell>
  );
}
