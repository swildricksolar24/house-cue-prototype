import { useState, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ListRow } from '../../../components/ListRow/ListRow';
import { NumberStepper } from '../../../components/NumberStepper/NumberStepper';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { portfolioProperties, type PortfolioProperty } from '../../data/sample';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { getPropertyRules, useAddedProperties, withoutRemoved } from '../../prototype/portfolio';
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
import './C88-property-managers-and-permissions.css';

const SUBTITLE = 'Managers act for you on the properties you choose. Removing a manager ends access at once; past actions stay in the log.';
const firstName = (name: string) => name.split(/\s+/)[0];
const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word === 'property' ? 'properties' : `${word}s`}`}`;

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
          field: { kind: 'text', placeholder: 'name@example.com or (602) 555-0142' },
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
  const { device, screenState, setScreenState } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';
  const fromSettings = useSearchParams()[0].get('from') === 'settings';
  const back = () => (fromSettings ? flow.go('C34') : flow.go('C79'));

  const added = useAddedProperties();
  const all = withoutRemoved([...portfolioProperties, ...added]);
  const managers = useManagers();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = managers.find((m) => m.id === selectedId) ?? managers[0];

  const [inviting, setInviting] = useState(false);
  const [inviteSeed, setInviteSeed] = useState(EMPTY_INVITE);
  const [inviteKey, setInviteKey] = useState(0);
  const [editingProps, setEditingProps] = useState(false);
  const [removing, setRemoving] = useState(false);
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

  const shortList = (ids: string[]) =>
    ids
      .map((id) => all.find((p) => p.id === id)?.short)
      .filter(Boolean)
      .join(', ');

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
  const onRowKey = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(id);
    }
  };

  const mobileMeta = (m: Manager) =>
    m.status === 'Invite pending'
      ? `Invite pending · ${plural(m.properties.length, 'property')}`
      : `${plural(m.properties.length, 'property')} · ${permSummary(m.perms).toLowerCase()} · limit $${m.limit}`;

  // The selected manager's permissions: switches, spend limit per request, Remove
  const panel = selected && (
    <>
      {PERM_ROWS.map((r) => (
        <Switch
          key={r.key}
          label={r.label}
          checked={selected.perms[r.key]}
          onCheckedChange={(on) => updateManager(selected.id, { perms: { ...selected.perms, [r.key]: on } })}
        />
      ))}
      <NumberStepper
        className="hc-c88-limit"
        title="Spend limit per request"
        helper="Can only lower your caps"
        value={selected.limit}
        min={0}
        max={capOf(selected.properties, all)}
        step={LIMIT_STEP}
        onValueChange={(v) => updateManager(selected.id, { limit: v })}
      />
      <Button variant="destructive" fullWidth onClick={() => setRemoving(true)}>
        Remove manager
      </Button>
    </>
  );

  const propertiesLine = selected && (
    <div className="hc-c88-props">
      <p className="hc-small hc-muted">Properties: {shortList(selected.properties)}</p>
      <Button variant="tertiary" size="tiny" onClick={() => setEditingProps(true)} aria-label={`Change ${firstName(selected.name)}’s properties`}>
        Edit
      </Button>
    </div>
  );

  const dialogs = (
    <>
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
      <MobileShell header={{ title: 'Property managers', onBack: back }} bottom={<BottomActions primaryLabel="Invite manager" onPrimary={openInvite} />}>
        {noticeBanner}
        {stateBlock ?? (
          <>
            <div className="hc-c88-rows">
              {managers.map((m) => (
                <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={m.id === selected?.id}
                  className={`hc-c88-row${m.id === selected?.id ? ' hc-c88-row--selected' : ''}`}
                  onClick={() => select(m.id)}
                  onKeyDown={onRowKey(m.id)}
                >
                  <ListRow title={m.company ? `${m.name} · ${m.company}` : m.name} description={mobileMeta(m)} />
                </div>
              ))}
            </div>
            {selected && (
              <section className="hc-c88-panel" aria-label={`${firstName(selected.name)}’s permissions`}>
                <h2 className="hc-c88-panel__title">{firstName(selected.name)}’s permissions</h2>
                {propertiesLine}
                {panel}
              </section>
            )}
          </>
        )}
        {dialogs}
      </MobileShell>
    );
  }

  return (
    <WebShell role="landlord" nav="portfolio">
      <div className="hc-c88-web">
        <header className="hc-c88-web__head">
          <div className="hc-c88-web__title">
            <ConsoleBreadcrumb
              parent={fromSettings ? 'Account' : 'Portfolio'}
              parentTo={screenPath(fromSettings ? 'C34' : 'C79')}
              current="Property managers and permissions"
            />
            <h1 className="hc-h2">Property managers and permissions</h1>
            <p className="hc-medium hc-muted">{SUBTITLE}</p>
          </div>
          <Button onClick={openInvite}>Invite manager</Button>
        </header>
        {noticeBanner}
        <div className="hc-c88-web__cols">
          <div className="hc-c88-web__main">
            {stateBlock ?? (
              <div className="hc-c88-table" role="table" aria-label="Property managers">
                <div className="hc-c88-table__row hc-c88-table__row--head" role="row">
                  <span role="columnheader">Manager</span>
                  <span role="columnheader">Properties</span>
                  <span role="columnheader">Permissions</span>
                  <span role="columnheader">Limit</span>
                  <span role="columnheader">Status</span>
                </div>
                {managers.map((m) => (
                  // The row shows this manager's permissions in the card; the name is the keyboard target
                  <div
                    key={m.id}
                    role="row"
                    className={`hc-c88-table__row hc-c88-table__row--body${m.id === selected?.id ? ' hc-c88-table__row--selected' : ''}`}
                    onClick={() => select(m.id)}
                  >
                    <span role="cell">
                      <button type="button" className="hc-c88-table__pick hc-medium-semibold" aria-pressed={m.id === selected?.id} onClick={() => select(m.id)}>
                        {m.name}
                      </button>
                    </span>
                    <span role="cell">
                      {m.properties.length} of {all.length}
                    </span>
                    <span role="cell">{permSummary(m.perms)}</span>
                    <span role="cell">${m.limit}</span>
                    <span role="cell">
                      <StatusPill label={m.status} tone={m.status === 'Active' ? 'success' : 'warning'} />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {!stateBlock && selected && (
            <aside className="hc-c88-web__side">
              <section className="hc-c88-card" aria-label={`${selected.name}’s permissions`}>
                <h2 className="hc-large-bold">{selected.name}</h2>
                {propertiesLine}
                {panel}
              </section>
            </aside>
          )}
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c88-fab" />
      {dialogs}
    </WebShell>
  );
}
