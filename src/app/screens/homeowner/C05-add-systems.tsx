import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { TabTitle } from '../../shells/Explainer';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { DataTable, TableAddButton, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { Navigate, useSearchParams } from 'react-router-dom';
import { AddApplianceDialog } from './_add-appliance-dialog';
import { homeTab, usePropertyCrumbs, useOpenItem } from './_home-links';
import { Banner } from '../../../components/Banner/Banner';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { itemAge, type HomeItem } from '../../data/sample';
import { addItem, homeItemsFor, listOrder, loadAddedItems, placesOf } from './_items';
import { ApplianceFlyout } from './_appliance-flyout';
import { TaskIcon } from './_task-icon';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Switch } from '../../../components/Switch/Switch';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useBlankForm, useNewUser } from '../../prototype/newUser';
import { loadRooms } from './_rooms';
import { BRANDS, categoriesFor, quickPicksFor } from './_appliance-options';
import { useDemoActions } from '../../prototype/DemoTools';
import { MobileShell } from '../../shells/MobileShell';
import { requestSetupSave, SETUP_SAVED_EVENT, useSetupFlow } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { plural } from '../../format';
import { useEmbedded } from '../../shells/Embedded';
import './C40-my-jobs.css';
import './C05-add-systems.css';

const VIEW_KEY = 'hc-appliances-view';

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
  const propName = usePropertyAddress();
  const crumbs = usePropertyCrumbs();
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
  // Review change: an added label photo can be removed (and replaced, below)
  const removePhoto = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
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
      <a className="hc-link" href={homeTab('rooms')} onClick={(e) => { e.preventDefault(); flow.go('C95', '?tab=rooms'); }}>
        this property's Rooms tab
      </a>
      .
    </>
  ) : undefined;
  const planNote = planNoteFor((blank ? 0 : 7) + loadAddedItems(freshOwner).length);
  // Review change: opened from Home's Your home card (?view=items) this screen is "Systems and appliances": the home's
  // items first (each opens C23 System detail), and Add an item opens the form below; Save item or Cancel come back to
  // the list. In the setup flow and the onboarding journey it stays the add form.
  // Review change: on the Home page's Appliances tab (C95, Embedded.tsx) it's always the list
  const embedded = useEmbedded();
  const listView = embedded || (!fromSetup && params.get('view') === 'items');
  const [adding, setAdding] = useState(() => !listView && params.get('add') === '1');
  // Review change: on the list (My Home's Appliances tab) Add an item opens the Add Appliance pop-up over it (?add=1
  // opens it at once); the form below is for setup and onboarding
  const [addOpen, setAddOpen] = useState(() => listView && params.get('add') === '1');
  const addDialog = addOpen && <AddApplianceDialog onSaved={() => setAddOpen(false)} onCancel={() => setAddOpen(false)} />;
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
      ? { name: category && category !== 'Other' ? category : 'Water Heater', brand: 'Northline', model: 'NL-50G-T2', serial: 'Q1018 4512 3', room, installed: 2018 }
      : { name: category, brand, model: model.trim(), serial, room };
  // Review change: Room is optional (no room: Whole home)
  const complete = device === 'mobile' || (!!category && !!brand && !!model.trim());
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
  // Review change: a stepped form: Category, then Brand, then Model and Serial; each is greyed out (with "Choose a …
  // first" under it) until the one before it is chosen. In the setup flow a greyed-out field still counts as missing
  // (data-setup-required). Room is optional and last, so the types are the whole Care Library list (they no longer
  // narrow to the room's). Phone: the item type chips, then Room.
  const roomCategories = categoriesFor('');
  const quickPicks = quickPicksFor('');
  const pickRoom = setRoom;
  const brandOpen = !!category;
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
    setCategory('Water Heater');
    // The sample's Garage if the home has one, else its first room
    setRoom(homeRooms.includes('Garage') ? 'Garage' : (homeRooms[0] ?? ''));
    setBrand('Northline');
    setModel('NL-50G-T2');
    setSerial('Q1018 4512 3');
  };
  useDemoActions(listView && !adding ? [] : [{ label: 'Homeowner Demo', onClick: fillDemo }]);
  // Review change: a room the homeowner added (e.g. Sunroom) gets its own card too
  const groupsOf = (rows: HomeItem[]) =>
    [...new Set(rows.flatMap(placesOf))]
      .map((place) => ({ place, items: rows.filter((i) => placesOf(i).includes(place)) }))
      .filter((g) => g.items.length > 0)
      // Review change: rooms in alphabetical order
      .sort((x, y) => x.place.localeCompare(y.place));
  type Group = ReturnType<typeof groupsOf>[number];
  // Review change: view as a table (every item, one row each) or as cards (one per room, the earlier layout); the
  // choice is kept for the session. Either way one search and filter sit at the top (one DataTable over every item:
  // the table layout, or its list layout drawing the room cards from the items found)
  const [view, setView] = useState<'table' | 'cards'>(() => (sessionStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'cards'));
  const pickView = (v: 'table' | 'cards') => {
    setView(v);
    sessionStorage.setItem(VIEW_KEY, v);
  };
  // Review change: a By room switch before the search (was a Table / By room pair after Sort): on, a card per room; off,
  // the table. A switch reads as something that stays on
  const viewToggle = (
    <Switch className="hc-c05-byroom" label="By Room" switchPosition="end" checked={view === 'cards'} onCheckedChange={(on) => pickView(on ? 'cards' : 'table')} />
  );
  // Review change: an appliance opens in a flyout over the list (_appliance-flyout.tsx: what it is, what needs you, what's
  // coming up); Visit Full Page there goes to its page (C23). Its arrows go through the appliances found, in the list's order
  const openPage = useOpenItem();
  const [flyId, setFlyId] = useState<string | null>(null);
  const openItem = setFlyId;
  const [shownIds, setShownIds] = useState<string[]>([]);
  const flyIds = view === 'cards' ? listOrder(listItems.filter((i) => shownIds.includes(i.id))) : shownIds;
  const flyout = flyId && <ApplianceFlyout id={flyId} ids={flyIds} onGo={setFlyId} onPage={openPage} onClose={() => setFlyId(null)} />;
  const icon = (i: HomeItem) => (
    <span className="hc-c40-job-icon" aria-hidden>
      <TaskIcon kind={i.icon} />
    </span>
  );
  const groupHead = (g: Group) => (
    <header className="hc-c05-room__head">
      <h2 className="hc-large-bold">{g.place}</h2>
      <span className="hc-small hc-muted">
        {plural(g.items.length, 'item')}
      </span>
    </header>
  );

  // Review change: the columns (Item, Where, Installed, Status): search, sort by any column, filter (Where, Status) and
  // drag columns into another order
  const columns: DataTableColumn<HomeItem>[] = [
        {
          key: 'item',
          label: 'Item',
          className: 'hc-c05-col--item',
          rowHeader: true,
          value: (i) => i.name,
          render: (i) => (
            <div className="hc-c40-job-cell">
              {icon(i)}
              <div className="hc-c40-job">
                <span>{i.name}</span>
                <span className="hc-small hc-muted">{i.model}</span>
              </div>
            </div>
          ),
        },
        { key: 'where', label: 'Where', className: 'hc-c05-col--where', filter: true, value: (i) => i.where, render: (i) => i.where },
        { key: 'installed', label: 'Installed', className: 'hc-c05-col--installed', value: (i) => i.installed || null, render: (i) => itemAge(i) },
        { key: 'status', label: 'Status', filter: true, value: (i) => i.status, render: (i) => <StatusPill label={i.status} tone={i.tone} /> },
  ];
  // A room card's table: the items found there, without its own search and filter (the one at the top covers them)
  const cardTable = (g: Group) => (
    <DataTable<HomeItem>
      id={`appliances-${g.place.toLowerCase().replace(/\s+/g, '-')}`}
      label="items"
      tools={false}
      rows={g.items}
      rowKey={(i) => i.id}
      onRowClick={(i) => openItem(i.id)}
      wrapClassName="hc-c40-table-wrap hc-c40-table-wrap--flush"
      tableClassName="hc-c40-table hc-c40-table--tenant hc-c05-items-table"
      columns={columns}
    />
  );
  // The phone's rows: icon, name, place and year under it, status pill on the right
  const rowsList = (rows: HomeItem[]) => (
    <div className="hc-c40-tenant-list">
      {rows.map((i) => (
        <div key={i.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => openItem(i.id)} role="button" tabIndex={0}>
          {icon(i)}
          <div className="hc-c40-tenant-row__text">
            <p className="hc-medium-semibold">{i.name}</p>
            <p className="hc-small hc-muted">{i.installed ? `${i.where} · ${i.installed}` : i.where}</p>
          </div>
          <StatusPill label={i.status} tone={i.tone} />
        </div>
      ))}
    </div>
  );
  // Cards: one per room, from the items found (an item in two rooms is in both cards)
  const roomCards = (rows: HomeItem[]) => (
    <div className="hc-c05-rooms">
      {groupsOf(rows).map((g) =>
        device === 'mobile' ? (
          <section key={g.place} className="hc-c05-room hc-c05-room--mobile">
            {groupHead(g)}
            {rowsList(g.items)}
          </section>
        ) : (
          <Card key={g.place} className="hc-c05-room" padding="large" gap={3}>
            {groupHead(g)}
            {cardTable(g)}
          </Card>
        ),
      )}
    </div>
  );
  // Review change: the title and Add Appliance, in the table's head: they, the switch and the search stay at the top
  // while the items scroll (under the property page's own header)
  // Review change: Add Appliance at the end of the table's line, after the Search, Filter and Sort icons (was by the title)
  const addAppliance = <TableAddButton label="Add Appliance" onClick={() => setAddOpen(true)} compact={device === 'mobile'} />;
  const titleHead = (
    <header className="hc-c05-web__head">
      <TabTitle>
        {/* Review change: on a property's Appliances (and the main menu's page) no title on screen: the highlighted menu
            item or tab names it (kept for screen readers) */}
        {embedded ? <h2 className="hc-visually-hidden">Appliances</h2> : device === 'mobile' ? <h2 className="hc-h4">Appliances</h2> : <h1 className="hc-h2">Appliances</h1>}
      </TabTitle>
      {listItems.length === 0 && addAppliance}
    </header>
  );
  // The one search and filter, over every item; the phone's Table view is one list of rows (no rooms)
  const appliances = (
    <DataTable<HomeItem>
      id="appliances-all"
      label="appliances"
      layout={view === 'table' && device !== 'mobile' ? 'table' : 'list'}
      renderList={view === 'cards' ? roomCards : rowsList}
      rows={listItems}
      rowKey={(i) => i.id}
      onRowClick={(i) => openItem(i.id)}
      searchText={(i) => `${i.model} ${i.where}`}
      onShownChange={(rows) => setShownIds(rows.map((i) => i.id))}
      wrapClassName="hc-c40-table-wrap"
      tableClassName="hc-c40-table hc-c40-table--tenant hc-c05-items-table"
      columns={columns}
      leading={viewToggle}
      head={titleHead}
      actions={addAppliance}
      compactTools
      sticky
      sortButton
    />
  );

  const noItems = (
    <StateBlock
      title="No appliances yet"
      body="Add your systems and appliances to track their care."
      actionLabel="Add Appliance"
      onAction={() => setAddOpen(true)}
    />
  );

  // Review change: the list lives on My Home (its Appliances tab); opened on its own (?view=items) it goes there
  if (listView && !embedded) return <Navigate to={homeTab('appliances', params.get('add') === '1' ? '&add=1' : '')} replace />;

  if (listView && !adding) {
    if (device === 'mobile') {
      return (
        <MobileShell
          header={{ title: 'Appliances' }}
          tab="home"
          bottom={embedded ? undefined : <BottomActions primaryLabel="Add Appliance" onPrimary={() => setAddOpen(true)} />}
        >
          {/* Review change: on the property's Appliances tab, the title and Add Appliance at the top (in the table's
              head when there are items), as on the web (was the button at the end of the list) */}
          {embedded && listItems.length === 0 && titleHead}
          {listItems.length === 0 ? noItems : appliances}
          {flyout}
          {addDialog}
        </MobileShell>
      );
    }
    return (
      <WebShell nav="home">
        <div className="hc-web">
          {/* Review change: Appliances (was Systems and appliances); on the Home page's Appliances tab, a section title
              (h2). With items it's in the table's head (sticky) */}
          {listItems.length === 0 && <div className="hc-c05-web__title">{titleHead}</div>}
          {listItems.length === 0 ? noItems : appliances}
        </div>
        {flyout}
        {addDialog}
      </WebShell>
    );
  }

  if (device === 'mobile') {
    if (stage === 'review') {
      return (
        <MobileShell
          header={{ title: 'Check the details', onBack: () => setStage('scan'), backInPage: true }}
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
          {/* Review change: the room starts unchosen for everyone; it's optional */}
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
        header={adding ? { title: 'Add an item', onBack: backToList, backInPage: true } : { title: 'Add an item' }}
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
        <ChipGroup role="radiogroup" aria-label="Item type">
          {quickPicks.map((c) => (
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
        {/* Review change: Room is optional, after the item type */}
        <Select label="Room" placeholder={roomPlaceholder} options={roomOptions} disabled={noRooms} helper={roomHelper} value={room} onValueChange={pickRoom} />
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
        {/* Review change: opened from the appliances list the breadcrumb shows the way back through My Home
            (My Home / Appliances / Add an item); elsewhere it's the automatic one */}
        <div className="hc-c05-web__title">
          {adding && !embedded && (
            <ConsoleBreadcrumb {...crumbs(propName, [{ label: 'Appliances', to: homeTab('appliances') }])} current="Add an item" />
          )}
          {/* Review change: on the Home page's Appliances tab the form is a section of that page (h2, no breadcrumb) */}
          {embedded ? <h2 className="hc-h3">Add an item</h2> : <h1 className="hc-h2">Add an item</h1>}
        </div>
        {/* Review change: one column. The Care Library form first, the label photo upload under it (so the "Or" moved to
            the upload card's title), then the actions outside the cards at the right: Save item (and Cancel when opened
            from Systems and appliances). In the setup flow Save item does the step's Save (checks the fields, marks it
            done, next step); from the list it goes back to the list. */}
        <Card className="hc-c05-card" padding="large" gap={3}>
          <h2 className="hc-large-bold">Pick from the Care Library</h2>
          {/* Review change: every dropdown in this form shows its label (Category, Brand, Room) */}
          {/* Review change: the form starts blank for everyone: nothing chosen in the dropdowns, model and serial
              empty with the sample answers as placeholders (Homeowner Demo in the helper menu fills them in) */}
          <Select
            label="Category" required
            placeholder="Choose a category"
            data-setup-required
            // Review change: options show just the category ("Water heater"), no "Category:" prefix
            options={roomCategories.map((c) => ({ value: c, label: c }))}
            value={category}
            onValueChange={setCategory}
          />
          <Select
            label="Brand" required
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
            label="Model number" required
            placeholder="e.g. NL-50G-T2"
            value={model}
            onValueChange={setModel}
            disabled={!modelOpen}
            helper={modelOpen ? undefined : 'Choose a brand first.'}
            data-setup-required
          />
          <Input label="Serial number" data-setup-optional placeholder="e.g. Q1018 4512 3" value={serial} onValueChange={setSerial} disabled={!modelOpen} />
          {/* Review change: Room is optional and last (no room: Whole home) */}
          <Select label="Room" data-setup-optional placeholder={roomPlaceholder} options={roomOptions} disabled={noRooms} helper={roomHelper} value={room} onValueChange={pickRoom} />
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
              {photo ? 'Replace' : 'Upload a photo'}
            </Button>
            {photo && (
              <Button variant="secondary" onClick={removePhoto}>
                Remove
              </Button>
            )}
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
