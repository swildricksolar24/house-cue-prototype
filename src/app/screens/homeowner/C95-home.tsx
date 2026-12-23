import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Explainer, TabExplainerProvider } from '../../shells/Explainer';
import { SuggestionsButton, SuggestionsPage, TaskSuggestions } from './_task-suggestions';
import { AllSuggestionsPage } from './_all-suggestions';
import type { ExplainerKey } from '../../explainers';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { setQuoteDefaults, useQuoteDefaults } from '../../prototype/quoteDefaults';
import { plural } from '../../format';
import { COUNTS } from './_quote-choices';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { useFlow } from '../../prototype/flow';
import { useCurrentHome, useSingleProperty } from '../../prototype/HomeContext';
import { homeownerPaths } from '../../shells/navPaths';
import { logActivity } from '../../prototype/activityLog';
import { usePropertyName } from '../../prototype/homeNickname';
import { getHomeRole, getHomeTypes, PROPERTY_TYPES, RENTAL_TYPES, setHomeTypes, usePropertiesChanged } from '../../prototype/properties';
import { getPeople, usePeopleChanged } from '../../prototype/propertyPeople';
import { completeSale, inactiveLabel, InactiveDialog, LeaveDialog, reactivateHomes, RemoveDialog, SellDialog } from './_property-status-dialogs';
import { useDemoActions } from '../../prototype/DemoTools';
import { FormDialog } from '../../shells/EditDialog';
import { Banner } from '../../../components/Banner/Banner';
import './_properties.css';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { homeDocCount } from './C24-document-vault';
import { useProjectCount } from './_tenant-jobs-list';
import { NoPropertyPage, PropertiesList } from './_properties-list';
import { homeTab, itemPath, propertiesPath } from './_home-links';
import { usePropertyMenu, type PropertyMenuKey } from './_property-menu';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { Embedded } from '../../shells/Embedded';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import AddSystems from './C05-add-systems';
import DocumentVault from './C24-document-vault';
import RoomsMaterials from './C63-rooms-materials';
import MaintenanceCalendar from './C11-maintenance-calendar';
import { useTasks } from './_tasks';
import MyJobs from './C40-my-jobs';
import PeopleAndAccess from './C35-household-and-caregiver-access';
import { AllPropertiesPage, type AllKind } from './_all-properties';
import { AllPeoplePage } from './_all-people';
import { AddPropertyDialog } from './_add-property-dialog';
import { BudgetBody } from './_budget';
import { CalendarPage } from './_calendar';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';
import {
  addProvider,
  FIELD_LABELS,
  loadAgentSettings,
  loadProperty,
  loadPropertyHistory,
  OTHER,
  PROPERTY_OPTIONS,
  providerOptions,
  saveAgentSettings,
  saveProperty,
  savePropertyHistory,
  UTILITIES,
  type AgentSettings,
  type PropertyChange,
  type PropertyInfo,
  type SingleChoiceKey,
  type UpkeepMode,
  type UtilityKey,
} from './_home-record';
import { homeItemsFor, setSystemItem, type SystemKey, useItemsChanged } from './_items';
import { getSavedHome } from './_onboarding';
import { PageTabs, type PageTab } from './_page-tabs';
import { RentalProjects } from './_rental-projects';
import { ApprovalLimitCard, RentalUnits } from './_rental-setup';
import { endAllTenants, isRental, RENTAL_TYPE, rentalProjectCount, tenantsOf, useRentalsChanged } from '../../prototype/rentals';
import { loadRooms } from './_rooms';
import { NotesPopup, RecordNotes } from './_record-notes';
import './C79-portfolio-dashboard.css';
import './C95-home.css';

/**
 * C95 Home — not in Figma yet (review request, Dec 2026). The homeowner's Home menu item, under Agent: everything about
 * the home in one place, as tabs (kept in the address, ?tab=):
 * - Property: address, home type, year built, outside construction, roof, foundation, size, and outside and utilities,
 *   saved per home (_home-record.ts)
 * - Rooms: Rooms and materials (C63), Appliances: Systems and appliances (C05 list), Documents: Documents (C24); each is
 *   the screen itself shown inside the tab (shells/Embedded.tsx), so adding, editing and opening work as on its own page
 * - Review change: the home's records live here, not under the Dashboard: an appliance opens as a pop-up on the
 *   Appliances tab (?item=<id>), and links elsewhere to rooms, appliances and documents open these tabs (_home-links.ts)
 * - Settings: how the agent handles the home's upkeep, repairs and improvements (a first set; more to come in review)
 */

const UPKEEP: { id: UpkeepMode; title: string }[] = [
  { id: 'remind', title: 'Remind me' },
  { id: 'suggest', title: 'Suggest and wait for my OK' },
  { id: 'book', title: 'Book routine upkeep for me' },
];

const QUOTES = COUNTS.map((n) => ({ value: n, label: plural(Number(n), 'quote') }));

/** A titled group of fields on the Property tab (review change: titles only, no explanation lines) */
function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card padding="large" gap={3} className="hc-c95-group">
      <h3 className="hc-large-bold">{title}</h3>
      <div className="hc-c95-grid">{children}</div>
    </Card>
  );
}

function PropertyTab({ fresh }: { fresh: boolean }) {
  const { home, homes, inactive, setHomeId } = useCurrentHome();
  const flow = useFlow();
  const navigate = useNavigate();
  const propName = usePropertyName();
  // Review change: Remove Property at the bottom of Details, after a confirmation that it can't be undone: the property
  // and its records come off the account, and you're taken to Properties with a note. Review change: Mark as Inactive
  // beside it (Reactivate Property once it's inactive), for a home you no longer own but whose records you keep
  // (prototype/properties.ts); Remove's confirmation offers it too. Review change: your only property can be sold, made
  // inactive or removed too; with none left, Property asks you to add one first.
  const [removing, setRemoving] = useState(false);
  const [inactivating, setInactivating] = useState(false);
  // Review change: Change Role is gone (your role comes from the invite). On a property shared with you, the only button
  // at the bottom is Leave This Property
  const mine = getHomeRole(fresh, home) === 'Owner';
  const [leaving, setLeaving] = useState(false);
  // Review change: Sell This Property, first of the owner's buttons (properties.ts SaleInfo)
  const [selling, setSelling] = useState(false);
  const off = inactive[home.id];
  const target = { id: home.id, name: propName, address: home.address };
  // Review change: with one property (no Properties list yet), Add Property at the bottom of Details
  const [adding, setAdding] = useState(false);
  // Review change: Solar System, Battery Backup and Generator: Yes puts the system on the Appliances list, No takes it off
  // (_items.ts setSystemItem), on every save and undo
  const syncSystems = (p: PropertyInfo) => (['solar', 'battery', 'generator'] as SystemKey[]).forEach((k) => setSystemItem(fresh, k, p[k] === 'Yes'));
  const [saved, setSaved] = useState<PropertyInfo>(() => loadProperty(fresh, home, getSavedHome()));
  const [info, setInfo] = useState<PropertyInfo>(saved);
  // Review change: no Save or Discard: every change saves as it's made, and Undo steps back through them (_home-record.ts)
  const [history, setHistory] = useState<PropertyChange[]>(() => loadPropertyHistory(fresh, home.id));
  const [note, setNote] = useState<string | null>(null);
  /** Saves `next` if it differs from what's saved, and adds the change to the Undo list */
  const commit = (next: PropertyInfo) => {
    setInfo(next);
    const changed = (Object.keys(next) as (keyof PropertyInfo)[]).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(saved[k]));
    if (!changed.length) return;
    const label = changed.map((k) => FIELD_LABELS[k]).join(', ');
    const list = [...history, { label, before: saved }].slice(-50);
    saveProperty(fresh, home.id, next);
    syncSystems(next);
    savePropertyHistory(fresh, home.id, list);
    setHistory(list);
    setSaved(next);
    setNote(`${label} saved`);
    logActivity({ category: 'home', title: `Changed ${label}`, detail: `My Home · ${home.address}` });
  };
  // Review change: Property Type, the first card: what kind of property it is (pick all that apply, at least one). It's
  // kept with the property (prototype/properties.ts); a change saves at once and joins the Undo list
  const [types, setTypes] = useState<string[]>(() => getHomeTypes(fresh, home.id));
  const [typeError, setTypeError] = useState(false);
  // Review change: taking Rental Property off a property with tenants first asks to end their access (stopRenting holds
  // the types it would then have)
  const [stopRenting, setStopRenting] = useState<string[] | null>(null);
  const renters = tenantsOf(fresh, home.id);
  const toggleType = (t: string) => {
    // Review change: one rental kind at a time (picking Short-Term Rental takes off Long-Term Rental, and back)
    const swapsRental = RENTAL_TYPES.includes(t);
    const next = types.includes(t)
      ? types.filter((x) => x !== t)
      : PROPERTY_TYPES.filter((x) => x === t || (types.includes(x) && !(swapsRental && RENTAL_TYPES.includes(x))));
    if (!next.length) return setTypeError(true);
    setTypeError(false);
    if (types.includes(RENTAL_TYPE) && !next.includes(RENTAL_TYPE) && renters.length) return setStopRenting(next);
    applyTypes(next);
  };
  const applyTypes = (next: string[]) => {
    const list = [...history, { label: 'Property Type', before: saved, types }].slice(-50);
    setHomeTypes(fresh, home.id, next);
    setTypes(next);
    savePropertyHistory(fresh, home.id, list);
    setHistory(list);
    setNote('Property Type saved');
    logActivity({ category: 'home', title: 'Changed Property Type', detail: `${next.join(', ')} · ${home.address}` });
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    if (last.types) {
      setHomeTypes(fresh, home.id, last.types);
      setTypes(last.types);
      setTypeError(false);
    }
    const list = history.slice(0, -1);
    saveProperty(fresh, home.id, last.before);
    syncSystems(last.before);
    savePropertyHistory(fresh, home.id, list);
    setHistory(list);
    setSaved(last.before);
    setInfo(last.before);
    setNote(`${last.label} undone`);
    logActivity({ category: 'home', title: `Undid a change to ${last.label}`, detail: `My Home · ${home.address}` });
  };
  /** A text field: typing changes the field; Enter or leaving the field saves it */
  const text = (key: keyof PropertyInfo, transform: (v: string) => string = (v) => v) => ({
    value: info[key] as string,
    onValueChange: (v: string) => setInfo((s) => ({ ...s, [key]: transform(v) })),
    onBlur: () => commit(info),
  });
  const set = (key: keyof PropertyInfo) => (v: string | string[]) => commit({ ...info, [key]: v });
  const select = (key: SingleChoiceKey, label: string) => (
    <Select label={label} placeholder="Choose…" options={PROPERTY_OPTIONS[key]} value={info[key]} onValueChange={set(key)} />
  );
  // Review change: Outside Construction and Roof Type pick one or more (toggle chips, the full width of the card)
  // Review change: chips A–Z with Other last (PROPERTY_OPTIONS); picking Other opens a field under the chips to say what
  // it is, and un-picking it clears what was typed
  const multi = (key: 'exterior' | 'roof', label: string) => {
    const chosen = info[key];
    const otherKey = key === 'exterior' ? 'exteriorOther' : 'roofOther';
    const toggle = (v: string) => {
      const on = !chosen.includes(v);
      const next = { ...info, [key]: on ? [...chosen, v] : chosen.filter((x) => x !== v) };
      commit(v === OTHER && !on ? { ...next, [otherKey]: '' } : next);
    };
    return (
      <fieldset className="hc-c95-wide hc-c95-multi">
        <legend className="hc-medium-semibold">{label}</legend>
        <ChipGroup>
          {PROPERTY_OPTIONS[key].map((o) => (
            <Chip key={o.value} selected={chosen.includes(o.value)} onClick={() => toggle(o.value)}>
              {o.label}
            </Chip>
          ))}
        </ChipGroup>
        {chosen.includes(OTHER) && (
          <Input
            label={`Other ${label}`}
            placeholder={key === 'exterior' ? 'e.g. Log siding' : 'e.g. Slate'}
            {...text(otherKey)}
            autoFocus
          />
        )}
      </fieldset>
    );
  };
  // Review change: each utility is a drop-down of who serves the home's area (_home-record.ts UTILITIES). Other opens a
  // field for the provider's name; Enter or leaving the field adds it to the list for good and picks it
  const [otherOpen, setOtherOpen] = useState<Partial<Record<UtilityKey, boolean>>>({});
  const [otherText, setOtherText] = useState<Partial<Record<UtilityKey, string>>>({});
  const utility = (u: (typeof UTILITIES)[number]) => {
    const open = Boolean(otherOpen[u.key]);
    const listed = providerOptions(u.key, info.city);
    const value = open ? OTHER : info[u.key];
    // A saved provider that isn't on this area's list still shows as chosen
    const options = value && !listed.some((o) => o.value === value) ? [{ value, label: value }, ...listed] : listed;
    const saveOther = () => {
      const name = (otherText[u.key] ?? '').trim();
      if (!name) return;
      addProvider(u.key, name);
      setOtherOpen((s) => ({ ...s, [u.key]: false }));
      setOtherText((s) => ({ ...s, [u.key]: '' }));
      commit({ ...info, [u.key]: name });
    };
    return (
      <div key={u.key} className="hc-c95-field">
        <Select
          label={u.label}
          placeholder="Choose…"
          options={options}
          value={value}
          onValueChange={(v) => {
            setOtherOpen((s) => ({ ...s, [u.key]: v === OTHER }));
            if (v !== OTHER) commit({ ...info, [u.key]: v });
          }}
        />
        {open && (
          <Input
            label={`Other ${u.label} Provider`}
            placeholder="Provider’s name"
            value={otherText[u.key] ?? ''}
            onValueChange={(v) => setOtherText((s) => ({ ...s, [u.key]: v }))}
            onBlur={saveOther}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // Saved once, on blur (not also by the tab's own Enter handler)
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
            }}
            autoFocus
          />
        )}
      </div>
    );
  };
  /** A home system asked Yes or No; once it's Yes, a link to its item on the Appliances tab */
  const system = (key: SystemKey, label: string) => (
    <div key={key} className="hc-c95-field">
      {select(key, label)}
      {info[key] === 'Yes' && (
        <Button variant="link" className="hc-c95-system-link" onClick={() => flow.go('C95', '?tab=appliances')}>
          Add details in Appliances
        </Button>
      )}
    </div>
  );
  const top = history[history.length - 1];

  // Review change: Enter in a text field saves it, as leaving the field does
  return (
    <div
      className="hc-c95-stack"
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        commit(info);
      }}
    >
      {/* Review change: an inactive property's details are kept read-only (Reactivate to change them) */}
      <fieldset className="hc-c95-fields" disabled={!!off}>
      <FieldGroup title="Property Type">
        <div className="hc-c95-wide hc-properties-types">
          <ChipGroup aria-label="Property Type">
            {PROPERTY_TYPES.map((t) => (
              <Chip key={t} selected={types.includes(t)} onClick={() => toggleType(t)}>
                {t}
              </Chip>
            ))}
          </ChipGroup>
          {typeError && (
            <p className="hc-input__error" role="alert">
              Keep at least one.
            </p>
          )}
        </div>
      </FieldGroup>
      {/* Review change: a long-term rental's units (_rental-setup.tsx); its tenants are on People */}
      <RentalUnits fresh={fresh} disabled={!!off} />
      <FieldGroup title="Address">
        {/* Review change: the field grid adds columns on a wide page (shells.css .hc-form-grid): the street spans two,
            the rest take one each (State and ZIP were a pair in one column) */}
        <Input className="hc-form-grid__span2" label="Street Address" required placeholder="e.g. 2218 W Palm Ln" {...text('street')} />
        {/* Review change: a second line for an apartment, suite or unit */}
        <Input label="Street Address 2" placeholder="Apartment, suite or unit number" {...text('street2')} />
        <Input label="City" required placeholder="e.g. Phoenix" {...text('city')} />
        <Input label="State" required maxLength={2} {...text('state', (v) => v.toUpperCase())} />
        <Input label="ZIP" required inputMode="numeric" maxLength={5} placeholder="85015" {...text('zip')} />
        {/* Review change: the nickname, after City, State and ZIP; once saved it shows in place of the address under page
            titles (blank: the address shows) */}
        <Input label="Property Nickname" placeholder="e.g. Palm Lane House" {...text('nickname')} />
      </FieldGroup>
      <FieldGroup title="Building">
        {select('homeType', 'Home Type')}
        <Input label="Year Built" inputMode="numeric" maxLength={4} placeholder="e.g. 1985" {...text('yearBuilt')} />
        {select('stories', 'Stories')}
        {select('foundation', 'Foundation')}
        {multi('exterior', 'Outside Construction')}
        {multi('roof', 'Roof Type')}
      </FieldGroup>
      <FieldGroup title="Size">
        <Input label="Living Area (Sq Ft)" inputMode="numeric" placeholder="e.g. 1,850" {...text('livingArea')} />
        <Input label="Lot Size" placeholder="e.g. 7,200 sq ft or 0.17 acres" {...text('lotSize')} />
        {select('bedrooms', 'Bedrooms')}
        {select('bathrooms', 'Bathrooms')}
        {select('garage', 'Garage')}
      </FieldGroup>
      {/* Review change: HOA has its own card after Size (it was in Outside and Utilities). Yes opens the community's name and
          who to contact there; changing it from Yes clears them */}
      <FieldGroup title="Homeowners Association (HOA)">
        <Select
          label="Do You Have an HOA?"
          placeholder="Choose…"
          options={PROPERTY_OPTIONS.hoa}
          value={info.hoa}
          onValueChange={(v) => commit(v === 'Yes' ? { ...info, hoa: v } : { ...info, hoa: v, hoaName: '', hoaContact: '', hoaEmail: '', hoaPhone: '' })}
        />
        {info.hoa === 'Yes' && (
          <>
            <Input label="HOA Community Name" required placeholder="e.g. Palm Lane Estates" {...text('hoaName')} />
            <Input label="Contact Person" placeholder="e.g. Property manager" {...text('hoaContact')} />
            <Input type="email" label="Contact Email" placeholder="e.g. office@palmlane-hoa.com" {...text('hoaEmail')} />
            <Input type="phone" label="Contact Phone" placeholder="e.g. (602) 555-0142" {...text('hoaPhone')} />
          </>
        )}
      </FieldGroup>
      <FieldGroup title="Outside and Utilities">
        {select('pool', 'Pool')}
        {UTILITIES.map(utility)}
        {system('solar', 'Solar System')}
        {system('battery', 'Battery Backup')}
        {system('generator', 'Generator')}
        {/* Review change: the Shutoff Map (was a button by the title), with the utilities it's about; a link, so it still
            opens while the property is inactive (its fields are read-only then) */}
        {!fresh && (
          <div className="hc-c95-wide hc-c95-linkrow">
            <Icon name="location" size={20} />
            <span className="hc-c95-linkrow__text">
              <span className="hc-medium-semibold">Shutoff Map</span>
              <span className="hc-small hc-muted">Where to turn off the water, gas and power</span>
            </span>
            <Link className="hc-c95-linkrow__open hc-focus-ring hc-medium-semibold" to={screenPath('C65', 'homeowner')}>
              Open
            </Link>
          </div>
        )}
      </FieldGroup>
      {/* Review change: the Undo row, at the end of the tab once there's been a change this session */}
      {(top || note) && (
        <div className="hc-c95-undo">
          <p className="hc-small hc-c95-saved" role="status">
            <Icon name="check" size={16} /> {note ?? 'All changes saved'}
          </p>
          <Button variant="secondary" size="small" onClick={undo} disabled={!top}>
            {top ? `Undo ${top.label}` : 'Undo'}
          </Button>
        </div>
      )}
      </fieldset>
      {/* Review change: Notes, as on rooms, appliances, tasks and projects (_record-notes.tsx) */}
      <RecordNotes target={{ kind: 'property', id: home.id, name: propName }} />
      <div className="hc-c95-remove">
        {!mine ? (
          <Button variant="destructive" onClick={() => setLeaving(true)}>
            Leave This Property
          </Button>
        ) : off?.sale?.status === 'transferred' ? null : off ? (
          <Button variant="secondary" onClick={() => reactivate(fresh, home, propName)}>
            {off.sale ? 'Cancel Sale' : 'Reactivate Property'}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setSelling(true)}>
              Sell This Property
            </Button>
            <Button variant="secondary" onClick={() => setInactivating(true)}>
              Mark as Inactive
            </Button>
          </>
        )}
        {mine && (
          <Button variant="destructive" onClick={() => setRemoving(true)}>
            Remove Property
          </Button>
        )}
      </div>
      {/* Review change: one property, so no Properties list yet: Add Property here (the list shows once there are two) */}
      {homes.length <= 1 && (
        <div className="hc-c95-add">
          <Button variant="secondary" leadingIcon="plus" onClick={() => setAdding(true)}>
            Add Property
          </Button>
          <p className="hc-small hc-muted">Add another home or a rental. Once you have two, Properties lists them all.</p>
        </div>
      )}
      {adding && (
        <AddPropertyDialog
          onSaved={(h) => {
            setAdding(false);
            setHomeId(h.id);
            navigate(propertiesPath());
          }}
          onCancel={() => setAdding(false)}
        />
      )}
      {stopRenting && (
        <FormDialog
          title="Stop renting this property?"
          description={`${renters.map((r) => r.name).join(', ')} ${renters.length === 1 ? 'loses' : 'lose'} access: they can no longer report issues or see the property in HouseCue. Its units and past requests come back if you make it a long-term rental again.`}
          fields={[]}
          values={{}}
          submitLabel="Stop Renting"
          submitVariant="destructive"
          countsAsEdit={false}
          width="wide"
          onSave={() => {
            endAllTenants(fresh, home.id);
            applyTypes(stopRenting);
            setStopRenting(null);
          }}
          onCancel={() => setStopRenting(null)}
        />
      )}
      {selling && <SellDialog fresh={fresh} target={target} onDone={() => setSelling(false)} onCancel={() => setSelling(false)} />}
      {leaving && (
        <LeaveDialog
          fresh={fresh}
          target={target}
          role={getHomeRole(fresh, home)}
          onDone={() => navigate(`${propertiesPath()}?removed=${encodeURIComponent(propName)}`)}
          onCancel={() => setLeaving(false)}
        />
      )}
      {inactivating && <InactiveDialog fresh={fresh} targets={[target]} onDone={() => setInactivating(false)} onCancel={() => setInactivating(false)} />}
      {removing && (
        <RemoveDialog
          fresh={fresh}
          targets={[target]}
          onDone={() => {
            setRemoving(false);
            navigate(`${propertiesPath()}?removed=${encodeURIComponent(propName)}`);
          }}
          onCancel={() => setRemoving(false)}
          // Review change: the gentler choice, for a home you'd rather keep the records of
          onInactiveInstead={
            off
              ? undefined
              : () => {
                  setRemoving(false);
                  setInactivating(true);
                }
          }
        />
      )}
    </div>
  );
}

function reactivate(fresh: boolean, home: { id: string; address: string }, name: string) {
  reactivateHomes(fresh, [{ id: home.id, name, address: home.address }]);
}

function SettingsTab({ fresh }: { fresh: boolean }) {
  const { home, inactive } = useCurrentHome();
  const off = !!inactive[home.id];
  const flow = useFlow();
  const [s, setS] = useState<AgentSettings>(() => loadAgentSettings(fresh, home.id));
  const usual = useQuoteDefaults();
  // Settings save as they change, like the app's other switches
  const update = (patch: Partial<AgentSettings>, label: string) => {
    logActivity({ category: 'agent', title: `Changed agent setting: ${label}`, detail: `My Home · ${home.address}` });
    apply(patch);
  };
  const apply = (patch: Partial<AgentSettings>) =>
    setS((prev) => {
      const next = { ...prev, ...patch };
      saveAgentSettings(fresh, home.id, next);
      return next;
    });
  const toggle = (key: keyof AgentSettings, title: string) => (
    <SettingRow title={title} checked={s[key] as boolean} onCheckedChange={(v) => update({ [key]: v }, title)} />
  );

  return (
    <div className="hc-c95-stack">
      {/* Review change: the agent is off for an inactive property, so its settings can't be changed */}
      {off && <p className="hc-medium hc-muted">The agent is off for this property while it’s inactive.</p>}
      <fieldset className="hc-c95-fields" disabled={off}>
      <Card padding="large" gap={3}>
        <h3 className="hc-large-bold">Upkeep</h3>
        <div role="radiogroup" aria-label="Upkeep" className="hc-c95-options">
          {UPKEEP.map((o) => (
            <OptionCard key={o.id} title={o.title} selected={s.upkeep === o.id} onClick={() => update({ upkeep: o.id }, `Upkeep, ${o.title}`)} />
          ))}
        </div>
      </Card>
      <Card padding="large" gap={3}>
        <h3 className="hc-large-bold">Repairs and improvements</h3>
        {/* Review change: your usual number (Settings, Quotes), the same for every property */}
        <Select label="Quotes to get before you choose" options={QUOTES} value={String(usual.count)} onValueChange={(v) => (setQuoteDefaults({ count: Number(v) }), update({}, 'Quotes to get'))} />
        {toggle('suggestImprovements', 'Suggest improvements')}
        {toggle('rebates', 'Look for rebates')}
        {toggle('endOfLife', 'Flag items near the end of their life')}
        {toggle('seasonal', 'Seasonal check-ups')}
        {toggle('permits', 'Track permits')}
      </Card>
      <Card padding="large" gap={3}>
        <h3 className="hc-large-bold">Pros</h3>
        {toggle('licensedOnly', 'Licensed and insured pros only')}
        {toggle('preferPast', 'Prefer pros you’ve used before')}
        {toggle('askBeforeEntry', 'Ask before anyone comes in while you’re away')}
      </Card>
      {/* Review change: a rental's approval limit (_rental-setup.tsx) */}
      <ApprovalLimitCard fresh={fresh} />
      {/* Review change: no descriptions on this tab; the two pages are plain links */}
      <Card padding="large" gap={3}>
        <h3 className="hc-large-bold">More agent settings</h3>
        <div className="hc-c95-links">
          <Button variant="secondary" onClick={() => flow.go('C07', '?from=home')}>
            Agent budget
          </Button>
          <Button variant="secondary" onClick={() => flow.go('C42')}>
            Agent preferences
          </Button>
        </div>
      </Card>
      </fieldset>
    </div>
  );
}

/**
 * Review change: the menu's Property item opens this screen with no tab: the list of the homeowner's properties
 * (_properties-list.tsx). A property's page is the tabs below (?tab=…), for the current home, with a switcher at the top.
 */
export default function Home(props: ScreenProps) {
  const [params] = useSearchParams();
  const { homes } = useCurrentHome();
  // Review change: the menu's Appliances, Documents and Records: that kind of record for all properties (?all=<kind>)
  const all = params.get('all');
  if (all === 'appliances' || all === 'documents' || all === 'budget') return <AllPropertiesPage kind={all as AllKind} />;
  if (all === 'people') return <AllPeoplePage />;
  if (all === 'suggestions') return <AllSuggestionsPage />;
  if (all === 'calendar') return <CalendarPage />;
  // Review change: no Properties list until there's a second property: with one, Property is that property's page; with
  // none (the only one was removed), a page that asks you to add one first (an Add Property pop-up)
  if (!homes.length) return <NoPropertyPage />;
  if (!params.get('tab') && !params.get('item')) return homes.length === 1 ? <Navigate to={homeTab('property')} replace /> : <PropertiesList />;
  return <PropertyPage {...props} />;
}

function PropertyPage(_: ScreenProps) {
  const { device } = usePrototype();
  const single = useSingleProperty();
  // Review change: an appliance is its own page now (C23, _home-links.ts itemPath); an old link to the pop-up
  // (?tab=appliances&item=<id>) goes there
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const openItemId = params.get('tab') === 'appliances' ? params.get('item') : null;
  // The tab counts follow appliances added in its pop-ups
  useItemsChanged();
  const { home, recordsHomeId, inactive, homes } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  const onlyHome = homes.length <= 1;
  // Review change: the prototype's sample rooms, appliances, plan, projects and documents belong to one property (the
  // account's first); another property's tabs are empty (they showed the first one's records), as on the all-properties
  // pages. An inactive property's Plan is off (no upkeep while it's inactive).
  const hasRecords = home.id === recordsHomeId;
  const off = inactive[home.id];
  const none = (text: string) => (
    <Card padding="large">
      <p className="hc-medium hc-muted">{text}</p>
    </Card>
  );
  // Review change: the title is the nickname, else the street address (was "My Home"; breadcrumbs show the street
  // address); under it what kind of property it is (Primary
  // Residence, Rental Property…, else your role, e.g. Caregiver), then how many rooms, appliances, documents and jobs it
  // has. Another property is opened from Properties (the breadcrumb, or back on the phone)
  const name = usePropertyName();
  usePropertiesChanged();
  useRentalsChanged();
  usePeopleChanged();
  useOwnerJobs();
  const mobile = device === 'mobile';
  const rooms = loadRooms(fresh).length;
  const items = homeItemsFor(fresh).length;
  const types = getHomeTypes(fresh, home.id);
  // Review change: under the title, each with its icon: the kind of property (the short names here: Primary, Additional,
  // Rental; the card and the Properties table keep the full ones), your role there (from the invite) and its
  // status (Active, or Inactive with why). The rooms, appliances, documents and projects it has were listed here before
  // the tabs got counts.
  const kind = types.length ? types.map((t) => t.split(' ')[0]).join(', ') : 'Type not set';
  const role = getHomeRole(fresh, home);
  const mine = role === 'Owner';
  // Review change: the role and the status open the same pop-ups as the buttons at the bottom of Details: your role opens
  // Sell This Property (the owner's) or Leave This Property (someone it's shared with); Active opens Mark as Inactive, and
  // Inactive reactivates it (as Reactivate Property does). Not while a sale is pending or done (the banner has those), and
  // not on your only active property, which can't be sold or made inactive (the title says why)
  const [selling, setSelling] = useState(false);
  const [inactivating, setInactivating] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const target = { id: home.id, name, address: home.address };
  const fact = (label: string, icon: IconName, text: string, extra: string, action: { label: string; run: () => void; blocked?: boolean } | null) => {
    const body = (
      <>
        <Icon name={icon} size={16} />
        <span className="hc-visually-hidden">{label}: </span>
        {text}
      </>
    );
    return action && !action.blocked ? (
      <button type="button" className={`hc-c95-fact hc-c95-fact--button${extra}`} title={action.label} onClick={action.run}>
        {body}
      </button>
    ) : (
      <span className={`hc-c95-fact${extra}`} title={label}>
        {body}
      </span>
    );
  };
  const roleAction = !mine
    ? { label: 'Leave This Property', run: () => setLeaving(true) }
    : off
      ? null
      : { label: 'Sell This Property', run: () => setSelling(true) };
  const statusAction = off?.sale
    ? null
    : off
      ? { label: 'Reactivate Property', run: () => reactivate(fresh, home, name) }
      : mine
        ? { label: 'Mark as Inactive', run: () => setInactivating(true) }
        : null;
  const summary = (
    <>
      {fact('Property type', 'house', kind, '', null)}
      {fact('Your role', 'account', role, '', roleAction)}
      {fact('Status', off ? 'lock' : 'success', off?.sale ? inactiveLabel(off) : off ? `Inactive · ${inactiveLabel(off)}` : 'Active', off ? '' : ' hc-c95-fact--active', statusAction)}
    </>
  );
  const statusDialogs = (
    <>
      {selling && <SellDialog fresh={fresh} target={target} onDone={() => setSelling(false)} onCancel={() => setSelling(false)} />}
      {inactivating && <InactiveDialog fresh={fresh} targets={[target]} onDone={() => setInactivating(false)} onCancel={() => setInactivating(false)} />}
      {leaving && (
        <LeaveDialog
          fresh={fresh}
          target={target}
          role={role}
          onDone={() => navigate(`${propertiesPath()}?removed=${encodeURIComponent(name)}`)}
          onCancel={() => setLeaving(false)}
        />
      )}
    </>
  );
  // Review change: a count on every tab that lists things, the same number of rows the tab shows
  const planCount = useTasks().tasks.filter((t) => !t.off).length;
  const projectCount = useProjectCount();
  const docCount = homeDocCount(fresh);

  // How many titles on the open tab took its Explainer mode snippet (TabTitle)
  const [tabTitled, setTabTitled] = useState(0);
  const tabs: PageTab[] = [
    // Review change: Details (was Property, the same as the menu item); the URL keeps ?tab=property
    { id: 'property', label: 'Details', content: <PropertyTab key={home.id} fresh={fresh} /> },
    {
      id: 'rooms',
      label: 'Rooms',
      count: hasRecords ? rooms : undefined,
      content: hasRecords ? (
        <Embedded>
          <RoomsMaterials variant="" />
        </Embedded>
      ) : (
        none('No rooms for this property yet.')
      ),
    },
    {
      id: 'appliances',
      label: 'Appliances',
      count: hasRecords ? items : undefined,
      content: !hasRecords ? (
        none('No appliances for this property yet.')
      ) : (
        <>
          <Embedded>
            <AddSystems variant="" />
          </Embedded>
          {openItemId && <Navigate to={itemPath(openItemId)} replace />}
        </>
      ),
    },
    // Review change: Plan and Projects after Appliances: this property's own upkeep and projects (the menu's Plan and
    // Projects show every property's)
    {
      id: 'plan',
      label: 'Tasks',
      count: hasRecords && !off ? planCount : undefined,
      content: off ? (
        none('Upkeep is off while this property is inactive. Reactivate it to plan upkeep again.')
      ) : hasRecords ? (
        <Embedded>
          <MaintenanceCalendar variant="" />
        </Embedded>
      ) : (
        none('Nothing planned for this property yet.')
      ),
    },
    // Review change: a rental's own projects (tenant requests, move-outs, turnover cleanings: _rental-projects.tsx) come
    // first, above the property's other projects
    {
      id: 'jobs',
      label: 'Projects',
      count: (hasRecords ? projectCount : 0) + rentalProjectCount(fresh, home.id) || undefined,
      content:
        hasRecords || isRental(fresh, home.id) ? (
          <div className="hc-c95-stack">
            {/* Its Quotes (view=quotes) are only the quotes */}
            {params.get('view') !== 'quotes' && <RentalProjects key={home.id} fresh={fresh} />}
            {hasRecords && (
              <Embedded>
                <MyJobs variant="" />
              </Embedded>
            )}
          </div>
        ) : (
          none('No projects for this property yet.')
        ),
    },
    // Review change: Budget before Documents: Coming Replacements and Savings (were buttons on Plan; _budget.tsx)
    {
      id: 'budget',
      label: 'Budget',
      content: off ? (
        none('Budgeting is off while this property is inactive. Reactivate it to plan replacements again.')
      ) : hasRecords ? (
        <BudgetBody />
      ) : (
        none('No replacements or savings for this property yet.')
      ),
    },
    {
      id: 'documents',
      // Review change: Documents (was Documentation), the same as its menu item
      label: 'Documents',
      count: hasRecords ? docCount : undefined,
      // Review change: the Health Report pinned first (was a button by the title), for a homeowner who has one
      content: (
        <div className="hc-c95-stack">
          {!fresh && (
            <Card padding="large" className="hc-c95-linkrow hc-c95-linkrow--card">
              <Icon name="shield" size={20} />
              <span className="hc-c95-linkrow__text">
                <span className="hc-medium-semibold">Health Report</span>
                <span className="hc-small hc-muted">A shareable summary of the home’s care, for buyers or insurers. Share a link from it.</span>
              </span>
              <Link className="hc-c95-linkrow__open hc-focus-ring hc-medium-semibold" to={screenPath('C72', 'homeowner')}>
                Open
              </Link>
            </Card>
          )}
          {hasRecords ? (
            <Embedded>
              <DocumentVault variant="" />
            </Embedded>
          ) : (
            none('No other documents for this property yet.')
          )}
        </div>
      ),
    },
    // Review change: Suggestions, People and Property Settings are pages under the side menu's Tools (were pop-ups); on
    // the phone the icons by the title open them (menuOnly: not in the tab row)
    ...(hasRecords && !off
      ? [{ id: 'suggestions', label: 'Suggestions', menuOnly: true, content: <SuggestionsPage project="?from=plan&prop=plan" mobile={mobile} /> }]
      : []),
    {
      id: 'people',
      label: 'People',
      menuOnly: true,
      content: (
        <div className="hc-c95-stack">
          <h2 className="hc-visually-hidden">People</h2>
          <p className="hc-small hc-muted">Who {name} is shared with, and what they can do.</p>
          <Embedded>
            <PeopleAndAccess variant="" />
          </Embedded>
        </div>
      ),
    },
    {
      id: 'settings',
      label: 'Property Settings',
      menuOnly: true,
      content: (
        <div className="hc-c95-stack">
          <h2 className="hc-visually-hidden">Property Settings</h2>
          <p className="hc-small hc-muted">How your agent looks after {name}. Changes save as you make them.</p>
          <SettingsTab key={home.id} fresh={fresh} />
        </div>
      ),
    },
  ];
  // Review change: People and Property Settings are pages of the property again (were pop-ups, before that tabs): the
  // side menu's Tools on the web, the icons by the title on the phone
  const peopleCount = getPeople(fresh, home.id).length + tenantsOf(fresh, home.id).length;
  // Review change: on the web the property's tabs and tools are its own side menu (_property-menu.tsx), beside the main
  // menu; the tab row and the icons by the title are hidden while it shows (wider than a phone: shells.css, C95-home.css)
  // Review change (project page): a property's Projects page showing its quotes lights up its Quotes row
  const propertyMenu = usePropertyMenu({ active: (params.get('tab') === 'jobs' && params.get('view') === 'quotes' ? 'quotes' : (params.get('tab') ?? 'property')) as PropertyMenuKey });
  // Review change: an inactive property says so above its tabs, with why, since when and Reactivate
  // Review change: a sale says where it stands instead (pending: waiting for the buyer, Cancel Sale; transferred: read-only)
  const sale = off ? off.sale : undefined;
  const transferred = sale?.status === 'transferred';
  useDemoActions(sale?.status === 'pending' ? [{ label: 'Buyer Accepts Transfer', onClick: () => completeSale(fresh, { id: home.id, name, address: home.address }) }] : []);
  const inactiveBanner = sale ? (
    <Banner
      tone={transferred ? 'info' : 'warning'}
      title={transferred ? `Transferred to ${sale.buyer} on ${sale.transferredOn}` : `Sale pending · waiting for ${sale.buyer} to accept${sale.healthReport ? ' · Health Report shared' : ''}`}
      className="hc-c95-inactive"
    >
      <span>
        {transferred
          ? 'It’s theirs now and read-only for you: its records stay here for your taxes and warranty claims, with your invoices and messages for it. Nothing can be added or changed.'
          : `We invited ${sale.email} on ${sale.sent}${sale.closing ? ` (closing ${sale.closing})` : ''}. Until they accept, it’s read-only for you, but you can still add documents.`}
      </span>
      {!transferred && (
        <Button variant="secondary" size="small" onClick={() => reactivate(fresh, home, name)}>
          Cancel Sale
        </Button>
      )}
    </Banner>
  ) : off && (
    <Banner tone="warning" title={`Inactive · ${inactiveLabel(off)} · since ${off.since}`} className="hc-c95-inactive">
      <span>Its records are kept. The agent, reminders and upkeep are off for it, and it doesn’t count toward your plan.</span>
      <Button variant="secondary" size="small" onClick={() => reactivate(fresh, home, name)}>
        Reactivate
      </Button>
    </Banner>
  );
  // Review change: once transferred, the records tabs can be looked at but nothing in them can be used (inert)
  // Review change: Explainer mode: a snippet at the top of each tab saying what it's for
  // Review change: under the tab's own title when it has one (TabTitle), else at the top of the tab
  const explained = tabs.map((t) => {
    const k = `tab-${t.id}` as ExplainerKey;
    return {
      ...t,
      // Review change: the suggestion box on the tabs some suggestions are about (Tasks has its own, above its title)
      intro: (
        <>
          {hasRecords && !off && (t.id === 'appliances' || t.id === 'budget') && <TaskSuggestions project="?from=plan&prop=plan" page={t.id} />}
          {tabTitled > 0 ? null : <Explainer k={k} />}
        </>
      ),
      content: (
        <TabExplainerProvider k={k} setTitled={setTabTitled}>
          {t.content}
        </TabExplainerProvider>
      ),
    };
  });
  const shownTabs = transferred
    ? explained.map((t) =>
        t.id === 'property'
          ? t
          : {
              ...t,
              content: (
                <div className="hc-c95-frozen" inert>
                  {t.content}
                </div>
              ),
            },
      )
    : explained;
  const tabsEl = (
    <>
      {inactiveBanner}
      <PageTabs tabs={shownTabs} label="Home sections" menu />
    </>
  );
  // Review change: by the title, only the gear: the property's settings (was the Settings tab). The Shutoff Map is on
  // Details (Outside and Utilities) and Emergency; the Health Report is pinned on Documents and offered when selling
  // Review change: Report Emergency, so it's there on every tab (was a panel at the top of Details; before that Emergency
  // in the side menu and the phone's home header). An emergency is a project with high priority: it opens the emergency
  // request (C22), which finds a 24/7 pro now. Not on an inactive property. Review change: on the web it's at the end of
  // the breadcrumb row, apart from the everyday icons by the title (was before them); on the phone, still before them.
  const emergency = !off && (
    <Button variant="secondary" size="small" leadingIcon="warning" className="hc-c95-emergency__button" onClick={() => navigate(screenPath('C22', 'homeowner'))}>
      Report Emergency
    </Button>
  );
  const forHome = (p: string) => `${p}${p.includes('?') ? '&' : '?'}home=${home.id}`;
  const gear = (
    <div className="hc-c95-records">
      {mobile && emergency}
      {/* Review change: the agent's suggestions for the property (_task-suggestions.tsx), with how many are waiting; the
          same list as the suggestion boxes on Tasks, Appliances and Budget */}
      {hasRecords && !off && <SuggestionsButton />}
      {/* Review change: this property's Messages and Calendar (?home=); the side menu's are for every property */}
      <Button variant="secondary" size="small" icon="chat" title="Messages" aria-label="Messages for this property" onClick={() => navigate(forHome(homeownerPaths.messages))} />
      <Button variant="secondary" size="small" icon="schedule" title="Calendar" aria-label="Calendar for this property" onClick={() => navigate(forHome(homeownerPaths.calendar))} />
      {/* Review change: an icon like the gear, with how many people in a badge on its corner (styled like the tabs' counts) */}
      <span className="hc-c95-iconbadge">
        <Button
          variant="secondary"
          size="small"
          icon="users"
          onClick={() => navigate(homeTab('people'))}
          aria-current={params.get('tab') === 'people' ? 'page' : undefined}
          title="People and access"
          aria-label={peopleCount ? `People and access, ${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}` : 'People and access'}
        />
        {peopleCount > 0 && (
          <span className="hc-c95-iconbadge__count" aria-hidden>
            {peopleCount}
          </span>
        )}
      </span>
      <Button variant="secondary" size="small" icon="settings" onClick={() => navigate(homeTab('settings'))} aria-current={params.get('tab') === 'settings' ? 'page' : undefined} title="Property settings" aria-label="Property settings" />
    </div>
  );

  // Review change: on the Appliances tab the sticky area runs from the tabs to the search bar: the tabs stick as on every
  // page (shells.css), and the list's own head (title, switch, search) sticks right under them (--hc-dt-sticky-top, from
  // where the tabs stick and their height). The property's header scrolls away.
  // Review change: the Plan tab's list too (its Calendar switch, search, Filter and Sort), and Quotes' and Projects'
  const stick = ['appliances', 'plan', 'jobs'].includes(params.get('tab') ?? '');
  const topRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const top = topRef.current;
    const box = top?.parentElement;
    if (!stick || !top || !box) return;
    const tabs = box.querySelector<HTMLElement>(':scope > .hc-c79-tabs');
    const set = () => {
      if (!tabs) return;
      // Review change: the web hides the tabs (the side menu has them), so the list pins at the very top: their sticky
      // `top` left an 8px strip where the rows showed above the tools
      const shown = getComputedStyle(tabs).display !== 'none';
      box.style.setProperty('--hc-dt-sticky-top', shown ? `${(parseFloat(getComputedStyle(tabs).top) || 0) + tabs.offsetHeight}px` : '0px');
    };
    // Once scrolling pins the list's head it gets a line and a soft shadow, so the rows going under it don't look cut
    // off. At rest it already sits right under the tabs, so "pinned" means it has moved down inside its list (it's the
    // list's first child: at rest its top is the list's top plus its own margin).
    const onScroll = () => {
      const head = box.querySelector<HTMLElement>('.hc-dt__top--sticky');
      const list = head?.parentElement;
      if (!head || !list) return;
      const moved = head.getBoundingClientRect().top - list.getBoundingClientRect().top - (parseFloat(getComputedStyle(head).marginTop) || 0);
      head.classList.toggle('is-stuck', moved > 0.5);
    };
    set();
    onScroll();
    const ro = new ResizeObserver(set);
    if (tabs) ro.observe(tabs);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      ro.disconnect();
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [stick, mobile]);

  if (mobile) {
    // Review change: with one property the Property tab opens this page, so Back always goes up to the Properties list
    // (where Add Property is), not to the page before
    return (
      <MobileShell header={onlyHome ? { title: name, showBack: false } : { title: name, backTo: propertiesPath(), backInPage: single }} tab="house" className="hc-c95">
        <div ref={topRef} className="hc-c95-mobile-head">
          <p className="hc-small hc-muted hc-c95-address">{summary}</p>
          {gear}
        </div>
        {tabsEl}
        {statusDialogs}
        <NotesPopup target={{ kind: 'property', id: home.id, name }} />
      </MobileShell>
    );
  }

  return (
    // Review change: a property's page is always under Property in the menu (the menu's Appliances, Documents and Records
    // are for all properties: _all-properties.tsx)
    <WebShell nav="house" className="hc-c95 hc-section-tabs" section={propertyMenu.menu}>
      <div className="hc-web">
        <div ref={topRef} className={onlyHome ? "hc-c95-top hc-c95-top--bare" : "hc-c95-top"}>
          {/* Review change: with one property there's no Properties list to go up to, and a breadcrumb only shows with
              more than one level, so there's none (was "Property" on its own); Report Emergency keeps the row */}
          <div className={onlyHome ? 'hc-c95-crumbs hc-c95-crumbs--bare' : 'hc-c95-crumbs'}>
            {/* Review change: no back arrow on the property's Quotes (Properties in the breadcrumb and All Properties in the
                menu go up) */}
            {!onlyHome && <ConsoleBreadcrumb parent="Properties" parentTo={propertiesPath()} current={home.address} onBack={params.get('tab') === 'jobs' && params.get('view') === 'quotes' ? null : undefined} />}
            {emergency}
          </div>
          <header className="hc-c95-head">
            <div className="hc-c95-head__title">
              <h1 className="hc-h2">{name}</h1>
              {gear}
            </div>
            <p className="hc-medium hc-muted hc-c95-address">{summary}</p>
          </header>
        </div>
        {tabsEl}
      </div>
      {statusDialogs}
      <NotesPopup target={{ kind: 'property', id: home.id, name }} />
      {propertyMenu.panel}
    </WebShell>
  );
}
