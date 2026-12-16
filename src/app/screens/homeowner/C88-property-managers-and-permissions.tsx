import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { NumberStepper } from '../../../components/NumberStepper/NumberStepper';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { DataTable } from '../../../components/DataTable/DataTable';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { portfolioProperties, type PortfolioProperty } from '../../data/sample';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { getPropertyRules, useAddedProperties, withoutRemoved } from '../../prototype/portfolio';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { AgentFab } from '../../shells/AgentFab';
import { FormDialog } from '../../shells/EditDialog';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { isEmail, isPhone } from './_editable-row';
import {
  addManager,
  LIMIT_STEP,
  PERM_ROWS,
  permSummary,
  removeManager,
  TEMPLATE_LIMIT,
  TEMPLATE_PERMS,
  updateManager,
  useManagers,
  type Manager,
} from './_managers';
import { Card } from '../../../components/Card/Card';
import './C88-property-managers-and-permissions.css';

const SUBTITLE = 'Managers act for you on the properties you choose. Removing a manager ends access at once; past actions stay in the log.';
const firstName = (name: string) => name.split(/\s+/)[0];
/** Review change: the manager's phone (their own, or the contact when they were invited by phone) and its tel: link */
const phoneOf = (m: Manager) => m.phone ?? (isPhone(m.contact) ? m.contact : undefined);
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
/** "Corinne Vasquez" → "CV", for the avatar in the managers table */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** The landlord's highest approval cap on these properties: a manager's limit per request can only be lower */
function capOf(ids: string[], all: PortfolioProperty[]): number {
  const caps = ids
    .map((id) => all.find((p) => p.id === id))
    .filter((p): p is PortfolioProperty => !!p)
    .map((p) => getPropertyRules(p.id)?.emergency ?? p.rules.emergency);
  return caps.length ? Math.max(...caps) : 600;
}

/** Property checkboxes (Invite manager and the properties dialog); at least one is needed */
function PropertyPicker({ all, selected, onChange, error }: { all: PortfolioProperty[]; selected: string[]; onChange: (ids: string[]) => void; error?: string }) {
  return (
    <fieldset className="hc-c88-picker">
      <legend className="hc-medium-semibold">Properties</legend>
      {all.map((p) => (
        <Checkbox
          key={p.id}
          label={`${p.short} · ${p.units}`}
          checked={selected.includes(p.id)}
          error={!!error}
          onChange={(e) => onChange(e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))}
        />
      ))}
      {error && (
        <p className="hc-small hc-c88-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

const PICK_ONE = 'Choose at least one property.';

/**
 * Invite a property manager: name, email or phone, and the properties they act on. They start with the template
 * permissions and limit, which can be changed once they're in the list. Prototype only: nothing is sent.
 */
function InviteDialog({
  all,
  taken,
  seed,
  onSend,
  onCancel,
}: {
  all: PortfolioProperty[];
  /** Emails / phones already invited (lowercase) */
  taken: string[];
  seed: { name: string; contact: string; properties: string[] };
  onSend: (m: Manager) => void;
  onCancel: () => void;
}) {
  const [properties, setProperties] = useState<string[]>(seed.properties);
  const [error, setError] = useState<string>();
  return (
    <FormDialog
      width="wide"
      title="Invite a property manager"
      description="They sign in with a one-time code, no password, and act only on the properties you choose."
      submitLabel="Send invite"
      fields={[
        { key: 'name', label: 'Full name', field: { kind: 'text', placeholder: 'First and last name' } },
        {
          key: 'contact',
          label: 'Email or phone',
          field: { kind: 'text', placeholder: 'name@example.com or 602-555-0142' },
          validate: (v) =>
            !isEmail(v) && !isPhone(v)
              ? 'Enter an email like name@example.com or a 10-digit phone number.'
              : taken.includes(v.toLowerCase())
                ? 'This manager is already invited.'
                : undefined,
        },
      ]}
      values={{ name: seed.name, contact: seed.contact }}
      beforeSave={() => {
        const ok = properties.length > 0;
        setError(ok ? undefined : PICK_ONE);
        return ok;
      }}
      onSave={(v) =>
        onSend({
          id: `manager-${Date.now().toString(36)}`,
          name: v.name,
          contact: v.contact,
          properties,
          perms: TEMPLATE_PERMS,
          limit: Math.min(TEMPLATE_LIMIT, capOf(properties, all)),
          status: 'Invite pending',
        })
      }
      onCancel={onCancel}
      after={
        <>
          <PropertyPicker
            all={all}
            selected={properties}
            error={error}
            onChange={(ids) => {
              setProperties(ids);
              if (ids.length) setError(undefined);
            }}
          />
          <p className="hc-small hc-muted">
            Permissions start from the template: approve, choose and book on; pay, billing and rules off. Change them once they’re in the list.
          </p>
        </>
      }
    />
  );
}

/** Change which properties a manager acts on */
function PropertiesDialog({ manager, all, onSave, onCancel }: { manager: Manager; all: PortfolioProperty[]; onSave: (ids: string[]) => void; onCancel: () => void }) {
  const [properties, setProperties] = useState(manager.properties);
  const [error, setError] = useState<string>();
  return (
    <FormDialog
      title={`${firstName(manager.name)}’s properties`}
      description={`${firstName(manager.name)} acts for you only on the properties you tick.`}
      fields={[]}
      values={{}}
      beforeSave={() => {
        const ok = properties.length > 0;
        setError(ok ? undefined : PICK_ONE);
        return ok;
      }}
      onSave={() => onSave(properties)}
      onCancel={onCancel}
    >
      <PropertyPicker
        all={all}
        selected={properties}
        error={error}
        onChange={(ids) => {
          setProperties(ids);
          if (ids.length) setError(undefined);
        }}
      />
    </FormDialog>
  );
}

const DEMO_INVITE = { name: 'Marisol Reyes', contact: 'marisol@saguaropm.example.com', properties: ['fourth', 'fairmount'] };
const EMPTY_INVITE = { name: '', contact: '', properties: [] as string[] };

/**
 * C88 Property managers and permissions — Figma mobile 263:7358, web 263:7359 (J1 Landlord portfolio, last step);
 * states: empty 263:6635 / 263:6884, loading 263:6713 / 263:7035, error 263:6797 / 263:7198.
 * The landlord invites managers and sets each one's permissions and a spend limit per request that can only lower the
 * landlord's caps. Remove ends access at once (past actions stay in the log). Kept for the visit (_managers.ts).
 */
export default function PropertyManagersAndPermissions(_: ScreenProps) {
  const { device, screenState: rawState, setScreenState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data, until they invite
  // someone: their own list (_managers.ts) then shows, with only the managers they invited
  const newUserState = useNewUserState(rawState, ['landlord']);
  const ownManagers = useManagers();
  const screenState = newUserState === 'empty' && rawState === 'default' && ownManagers.length > 0 ? 'default' : newUserState;
  const mobile = device === 'mobile';
  // Review change: this page is the Managers section of the landlord nav, however it's opened (the nav, the Portfolio's
  // Property managers button or Account): Managers is highlighted, the breadcrumb starts at Managers, and a phone shows
  // the tab bar (it used to keep Back and a breadcrumb to Portfolio or Account)

  const added = useAddedProperties();
  // Review change: the new landlord (prototype/newUser.ts) picks from only the properties they added, not Biff's five
  const newLandlord = useNewUser() === 'landlord';
  const all = withoutRemoved([...(newLandlord ? [] : portfolioProperties), ...added]);
  const managers = useManagers();
  // Review change: what a manager can be found by in the tables' search (besides the columns)
  const managerSearch = (m: Manager) => [m.company ?? '', m.contact, m.phone ?? ''].join(' ');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = managers.find((m) => m.id === selectedId) ?? managers[0];

  const [inviting, setInviting] = useState(false);
  const [inviteSeed, setInviteSeed] = useState(EMPTY_INVITE);
  const [inviteKey, setInviteKey] = useState(0);
  const [editingProps, setEditingProps] = useState(false);
  const [removing, setRemoving] = useState(false);
  // Review change: the manager whose details are open (the Details button at the end of their row)
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = managers.find((m) => m.id === viewingId) ?? null;
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);

  const openInvite = () => {
    setInviteSeed(EMPTY_INVITE);
    setInviting(true);
  };
  // Shortcut: fill the invite with a sample manager
  useDemoActions(
    inviting
      ? [
          {
            label: 'Landlord Demo',
            onClick: () => {
              setInviteSeed(DEMO_INVITE);
              setInviteKey((k) => k + 1);
            },
          },
        ]
      : [],
  );


  const state = screenState !== 'default' ? screenState : managers.length === 0 ? 'empty' : 'default';

  const stateBlock =
    state === 'loading' ? (
      <div className="hc-c88-stack" aria-busy>
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} label="Loading managers" />
        ))}
      </div>
    ) : state === 'empty' ? (
      <StateBlock title="No managers yet" body="Invite a property manager to approve, book or manage tenants for you." actionLabel="Get started" onAction={openInvite} />
    ) : state === 'error' ? (
      <StateBlock kind="error" title="Could not load managers" body="Check your connection and try again. Your data is safe." actionLabel="Try again" onAction={() => setScreenState('default')} />
    ) : null;

  const noticeBanner = notice && (
    <Banner tone="success" title={notice.title}>
      {notice.body}
    </Banner>
  );

  const select = (id: string) => setSelectedId(id);

  // Review change: the selected manager's card, redesigned: a header (name, contact, status), Properties as tags with
  // Change, the permissions in two groups (Jobs; Tenants and account) with a line each and an "on" count, the spend
  // limit with the landlord's cap, and a quieter Remove at the bottom (was a plain list of switches and a full-width
  // red button)
  const permGroup = (m: Manager, group: 'jobs' | 'admin', title: string) => (
    <div className="hc-c88-perms__group" role="group" aria-label={title}>
      <h4 className="hc-c88-perms__group-title">{title}</h4>
      {PERM_ROWS.filter((r) => r.group === group).map((r) => (
        <SettingRow
          key={r.key}
          title={r.label}
          description={r.hint}
          checked={m.perms[r.key]}
          onCheckedChange={(on) => updateManager(m.id, { perms: { ...m.perms, [r.key]: on } })}
        />
      ))}
    </div>
  );
  const managerCard = (m: Manager) => {
    const cap = capOf(m.properties, all);
    const onCount = PERM_ROWS.filter((r) => m.perms[r.key]).length;
    return (
      <>
        {/* Review change: no header block here (the name, contact, status and Call): the list above shows the name,
            phone (tap to call) and status */}

        <section className="hc-c88-sec" aria-labelledby={`hc-c88-props-${m.id}`}>
          <div className="hc-c88-sec__head">
            <h3 id={`hc-c88-props-${m.id}`} className="hc-c88-sec__title">
              Properties <span className="hc-muted">· {m.properties.length} of {all.length}</span>
            </h3>
            <Button variant="tertiary" size="tiny" onClick={() => setEditingProps(true)} aria-label={`Change ${firstName(m.name)}’s properties`}>
              Change
            </Button>
          </div>
          <ul className="hc-c88-tags">
            {m.properties.map((id) => {
              const p = all.find((x) => x.id === id);
              return p ? (
                <li key={id} className="hc-c88-tag">
                  <Icon name="home" size={16} aria-hidden />
                  {p.short}
                </li>
              ) : null;
            })}
          </ul>
        </section>

        <section className="hc-c88-sec" aria-labelledby={`hc-c88-perms-${m.id}`}>
          <div className="hc-c88-sec__head">
            <h3 id={`hc-c88-perms-${m.id}`} className="hc-c88-sec__title">
              What {firstName(m.name)} can do <span className="hc-muted">· {onCount} of {PERM_ROWS.length} on</span>
            </h3>
          </div>
          <div className="hc-c88-perms">
            {permGroup(m, 'jobs', 'Projects')}
            {permGroup(m, 'admin', 'Tenants and account')}
          </div>
        </section>

        <section className="hc-c88-sec" aria-label="Spend limit">
          <NumberStepper
            className="hc-c88-limit"
            title="Spend limit per request"
            helper={`Up to your own cap on these properties, $${cap}`}
            value={m.limit}
            min={0}
            max={cap}
            step={LIMIT_STEP}
            onValueChange={(v) => updateManager(m.id, { limit: v })}
          />
        </section>

        <footer className="hc-c88-card__foot">
          <p className="hc-small hc-muted">Removing ends access at once. Past actions stay in the log.</p>
          <Button variant="secondary" size="small" className="hc-c88-remove" onClick={() => setRemoving(true)}>
            Remove manager
          </Button>
        </footer>
      </>
    );
  };

  const dialogs = (
    <>
      {viewing && (
        // Review change: a manager's details: status, email, phone (tap to call), properties, what they can do, limit
        <FormDialog
          title={viewing.name}
          description={viewing.company ? `Property manager · ${viewing.company}` : 'Property manager'}
          fields={[]}
          values={{}}
          submitLabel="Done"
          cancelLabel={null}
          countsAsEdit={false}
          onSave={() => setViewingId(null)}
          onCancel={() => setViewingId(null)}
        >
          <div className="hc-c88-details">
            <DetailRow
              label="Status"
              value={
                viewing.status === 'Active'
                  ? 'Active'
                  : `Invite pending · sent to ${viewing.contact}`
              }
            />
            {isEmail(viewing.contact) && <DetailRow label="Email" value={viewing.contact} />}
            {phoneOf(viewing) && (
              <DetailRow
                label="Phone"
                value={
                  <a className="hc-c88-tel" href={telHref(phoneOf(viewing)!)} aria-label={`Call ${viewing.name}, ${phoneOf(viewing)}`}>
                    {phoneOf(viewing)}
                    <span className="hc-c88-tel__icon"><Icon name="phone" size={16} aria-hidden /></span>
                  </a>
                }
              />
            )}
            <DetailRow
              label={`Properties · ${viewing.properties.length} of ${all.length}`}
              value={viewing.properties.map((id) => all.find((p) => p.id === id)?.short).filter(Boolean).join(', ') || 'None'}
            />
            <DetailRow label={`Can do · ${PERM_ROWS.filter((r) => viewing.perms[r.key]).length} of ${PERM_ROWS.length}`} value={permSummary(viewing.perms)} />
            <DetailRow label="Spend limit per request" value={`$${viewing.limit}`} />
          </div>
        </FormDialog>
      )}
      {inviting && (
        <InviteDialog
          key={inviteKey}
          all={all}
          taken={managers.map((m) => m.contact.toLowerCase())}
          seed={inviteSeed}
          onSend={(m) => {
            addManager(m);
            setSelectedId(m.id);
            setInviting(false);
            if (screenState !== 'default') setScreenState('default');
            setNotice({ title: `Invite sent to ${m.name}`, body: `${firstName(m.name)} signs in with a one-time code sent to ${m.contact}; no password. Set what they can do below.` });
          }}
          onCancel={() => setInviting(false)}
        />
      )}
      {editingProps && selected && (
        <PropertiesDialog
          manager={selected}
          all={all}
          onSave={(ids) => {
            updateManager(selected.id, { properties: ids, limit: Math.min(selected.limit, capOf(ids, all)) });
            setEditingProps(false);
          }}
          onCancel={() => setEditingProps(false)}
        />
      )}
      {removing && selected && (
        <FormDialog
          title={`Remove ${selected.name}?`}
          description={`${firstName(selected.name)} loses access to your properties at once. Past actions stay in the log.`}
          fields={[]}
          values={{}}
          submitLabel="Remove manager"
          submitVariant="destructive"
          onSave={() => {
            removeManager(selected.id);
            setSelectedId(null);
            setRemoving(false);
            setNotice({ title: `${selected.name} removed`, body: 'Their access ended now. Past actions stay in the log.' });
          }}
          onCancel={() => setRemoving(false)}
        />
      )}
    </>
  );

  if (mobile) {
    return (
      <MobileShell
        header={{ title: 'Property managers', showBack: false }}
        role="landlord"
        tab="managers"
      >
        <Button fullWidth onClick={openInvite}>
          Invite manager
        </Button>
        {noticeBanner}
        {/* Review change: one card: the managers list at the top, then the selected manager's details (were two cards) */}
        {stateBlock ?? (
          <Card className="hc-c88-card" aria-label="Property managers">
            {/* Review change: the rows match the web table: initials avatar, the name (bigger), company and a
                tap-to-call phone, then properties, permissions and limit, with the status at the right; the
                selected row has a blue bar and a blue avatar (were HC/List Rows with one line of text) */}
            {/* Review change: the list now uses the shared DataTable's list layout (search, a Status filter, Sort by) */}
            <DataTable<Manager>
              id="property-managers-list"
              label="property managers"
              layout="list"
              rows={managers}
              rowKey={(m) => m.id}
              searchText={managerSearch}
              columns={[
                { key: 'manager', label: 'Manager', value: (m) => m.name, render: (m) => m.name },
                { key: 'properties', label: 'Properties', value: (m) => m.properties.length, render: (m) => m.properties.length },
                { key: 'limit', label: 'Limit', value: (m) => m.limit, render: (m) => m.limit },
                { key: 'status', label: 'Status', filter: true, value: (m) => m.status, render: (m) => m.status },
              ]}
              renderList={(found) => (
                <div className="hc-c88-rows" role="list" aria-label="Property managers">
                  {found.map((m) => {
                    const phone = phoneOf(m);
                    const on = m.id === selected?.id;
                    return (
                      <div key={m.id} role="listitem" className={`hc-c88-row${on ? ' hc-c88-row--selected' : ''}`} onClick={() => select(m.id)}>
                        <span className="hc-c88-avatar" aria-hidden>
                          {initials(m.name)}
                        </span>
                        <div className="hc-c88-row__body">
                          <div className="hc-c88-row__top">
                            <button type="button" className="hc-c88-table__pick" aria-pressed={on} onClick={() => select(m.id)}>
                              {m.name}
                            </button>
                            <StatusPill label={m.status} tone={m.status === 'Active' ? 'success' : 'warning'} />
                          </div>
                          <span className="hc-c88-table__sub">
                            {m.company ?? (phone ? null : m.contact)}
                            {phone && (
                              <>
                                {m.company ? ' · ' : null}
                                <a className="hc-c88-tel" href={telHref(phone)} onClick={(e) => e.stopPropagation()} aria-label={`Call ${m.name}, ${phone}`}>
                                  {phone}
                                  <span className="hc-c88-tel__icon"><Icon name="phone" size={16} aria-hidden /></span>
                                </a>
                              </>
                            )}
                          </span>
                          <div className="hc-c88-row__foot">
                            <span className="hc-c88-row__meta">
                              {m.properties.length} of {all.length} properties · {PERM_ROWS.filter((r) => m.perms[r.key]).length} of {PERM_ROWS.length} on · ${m.limit} per request
                            </span>
                            <Button
                              variant="secondary"
                              size="tiny"
                              className="hc-c88-details-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingId(m.id);
                              }}
                              aria-label={`View details about ${m.name}`}
                            >
                              Details
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            />
            {selected && (
              <section className="hc-c88-card__detail" aria-label={`${selected.name}’s permissions`}>
                {managerCard(selected)}
              </section>
            )}
          </Card>
        )}
        {dialogs}
      </MobileShell>
    );
  }

  return (
    <WebShell role="landlord" nav="managers">
      <div className="hc-web">
        <header className="hc-c88-web__head">
          <div className="hc-c88-web__title">
            <ConsoleBreadcrumb parent="Managers" parentTo={screenPath('C88')} current="Property managers and permissions" />
            <h1 className="hc-h2">Property managers and permissions</h1>
            <p className="hc-medium hc-muted">{SUBTITLE}</p>
          </div>
          <Button onClick={openInvite}>Invite manager</Button>
        </header>
        {noticeBanner}
        {/* Review change: one card: the managers table at the top, then the selected manager's details (the table
            was its own card above the details card) */}
        <div className="hc-c88-web__main">
          {stateBlock ?? (
            <Card className="hc-c88-card">
              {/* Review change: the rows redesigned: an initials avatar with the name and company or contact, the
                  properties and permissions as counts with a line under each, the limit per request, and the status;
                  the selected row has a blue bar at its left */}
              {/* Review change: the table now uses the shared DataTable (search, sort, a Status filter, columns dragged
                  into another order); a row shows this manager's permissions in the card */}
              <DataTable<Manager>
                id="property-managers"
                label="property managers"
                rows={managers}
                rowKey={(m) => m.id}
                onRowClick={(m) => select(m.id)}
                rowClassName={(m) => `hc-c88-table__row hc-c88-table__row--body${m.id === selected?.id ? ' hc-c88-table__row--selected' : ''}`}
                searchText={managerSearch}
                wrapClassName="hc-c88-table"
                tableClassName="hc-c88-dt"
                columns={[
                  {
                    key: 'manager',
                    label: 'Manager',
                    // Review change: each column carries its width (its track in the row grid), so it moves with a dragged column
                    width: 'minmax(180px, 1fr)',
                    className: 'hc-c88-table__who',
                    value: (m) => m.name,
                    render: (m) => (
                      <>
                        <span className="hc-c88-avatar" aria-hidden>
                          {initials(m.name)}
                        </span>
                        <span className="hc-c88-table__stack">
                          <button type="button" className="hc-c88-table__pick" aria-pressed={m.id === selected?.id} onClick={() => select(m.id)}>
                            {m.name}
                          </button>
                          <span className="hc-c88-table__sub">
                            {m.company ?? (phoneOf(m) ? null : m.contact)}
                            {phoneOf(m) && (
                              <>
                                {m.company ? ' · ' : null}
                                <a className="hc-c88-tel" href={telHref(phoneOf(m)!)} onClick={(e) => e.stopPropagation()} aria-label={`Call ${m.name}, ${phoneOf(m)}`}>
                                  {phoneOf(m)}
                                  <span className="hc-c88-tel__icon"><Icon name="phone" size={16} aria-hidden /></span>
                                </a>
                              </>
                            )}
                          </span>
                        </span>
                      </>
                    ),
                  },
                  {
                    key: 'properties',
                    label: 'Properties',
                    width: '72px',
                    className: 'hc-c88-table__stack',
                    value: (m) => m.properties.length,
                    render: (m) => (
                      <span>
                        {m.properties.length} of {all.length}
                      </span>
                    ),
                  },
                  {
                    key: 'perms',
                    label: 'Can do',
                    width: '64px',
                    className: 'hc-c88-table__stack',
                    value: (m) => PERM_ROWS.filter((r) => m.perms[r.key]).length,
                    render: (m) => (
                      <span title={permSummary(m.perms)}>
                        {PERM_ROWS.filter((r) => m.perms[r.key]).length} of {PERM_ROWS.length}
                      </span>
                    ),
                  },
                  { key: 'limit', label: 'Limit', width: '64px', className: 'hc-c88-table__stack', value: (m) => m.limit, render: (m) => <span>${m.limit}</span> },
                  { key: 'status', label: 'Status', width: '104px', filter: true, value: (m) => m.status, render: (m) => <StatusPill label={m.status} tone={m.status === 'Active' ? 'success' : 'warning'} /> },
                  {
                    key: 'details',
                    label: '',
                    fixed: true,
                    width: 'auto',
                    className: 'hc-c88-table__end',
                    render: (m) => (
                      <Button
                        variant="secondary"
                        size="tiny"
                        className="hc-c88-details-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingId(m.id);
                        }}
                        aria-label={`View details about ${m.name}`}
                      >
                        Details
                      </Button>
                    ),
                  },
                ]}
              />
              {selected && (
                <section className="hc-c88-card__detail" aria-label={`${selected.name}’s permissions`}>
                  {managerCard(selected)}
                </section>
              )}
            </Card>
          )}
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c88-fab" />
      {dialogs}
    </WebShell>
  );
}
