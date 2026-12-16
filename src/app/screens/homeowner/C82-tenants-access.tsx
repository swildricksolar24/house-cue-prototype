import { TextDatePicker } from '../../../components/DatePicker/DatePicker';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AgentFab } from '../../shells/AgentFab';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { findProperty, type PropertyTenant } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { useAddedProperties } from '../../prototype/portfolio';
import { usePrototype } from '../../prototype/PrototypeContext';
import { screenPath } from '../../prototype/journeys';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C82-tenants-access.css';

type Tenant = PropertyTenant;

const SEES_BODY = 'Report categories you allow, status only (costs hidden), and prior maintenance projects. Never earlier tenants’ requests (#189).';

/** C82 Tenants & access (invite) — Figma mobile 272:32085, web 272:32952; states 263:2389/2445/2505 (mobile), 263:2570/2712/2866 (web) */
export default function TenantsAccess(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  // Review change: the tenants are those of the property in ?property=<id> (from its detail page); Back returns there and
  // Send invite adds a pending invite here. Without it (the landlord journey) it's 1418 E Roosevelt St, as before.
  const [params] = useSearchParams();
  // Review change: the new landlord (prototype/newUser.ts) sees only their own properties (prototype/portfolio.ts): the
  // one in ?property=<id>, else the first they added, never Mesa Verde Holdings' 1418 E Roosevelt St. With none added
  // yet the page shows its empty state.
  const newLandlord = useNewUser() === 'landlord';
  const own = useAddedProperties();
  const found = findProperty(params.get('property'));
  const noOwn = newLandlord && own.length === 0;
  const p = newLandlord && !own.some((o) => o.id === found.id) ? (own[0] ?? found) : found;
  const fromDetail = params.has('property') && !noOwn;
  const tenants: Tenant[] = noOwn ? [] : p.tenants;
  const newState = useNewUserState(screenState, ['landlord']);
  const state = noOwn ? newState : screenState;
  const back = fromDetail ? () => flow.go('C79', `?property=${p.id}`) : flow.goBack;
  const [invited, setInvited] = useState<Tenant[]>([]);
  const [inviting, setInviting] = useState(false);
  // Review change: the invite form starts blank for everyone; the sample tenant (Otis Peabody, his email, Dec 1, 2026)
  // is the helper menu's Landlord Demo fill-in
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [moveIn, setMoveIn] = useState('');
  const [coTenant, setCoTenant] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [resent, setResent] = useState(false);
  // The invite form shows on web always, on the phone once Invite tenant is tapped
  const formShown = device === 'web' || inviting;
  useDemoActions(
    formShown
      ? [
          {
            label: 'Landlord Demo',
            onClick: () => {
              setName('Otis Peabody');
              setContact('otis.peabody@example.com');
              setMoveIn('Dec 1, 2026');
            },
          },
        ]
      : [],
  );

  // Move-out (C87) is built for 1418 E Roosevelt St's Unit B only
  const canMoveOut = !noOwn && p.id === 'roosevelt';
  const moveOut = () => flow.go('C87');
  // The invite Resend / Revoke act on (the property's pending one)
  const pendingId = tenants.find((t) => t.status === 'Invite pending')?.id;
  const shown = [...tenants.filter((t) => !(revoked && t.id === pendingId)), ...invited];
  // Review change: the tenants table's columns (shared DataTable; the phone list searches, filters and sorts by the same).
  // Each carries its width (its track in the row grid), so the width moves with a dragged column
  const since = (t: Tenant) => (t.id === pendingId && resent ? 'Sent today' : t.since);
  const tenantColumns: DataTableColumn<Tenant>[] = [
    { key: 'tenant', label: 'Tenant', width: 'minmax(0, 1fr)', value: (t) => t.name, render: (t) => <span className="hc-medium-semibold">{t.name}</span> },
    { key: 'unit', label: 'Unit', width: '56px', filter: true, value: (t) => t.unit, render: (t) => t.unit },
    { key: 'status', label: 'Status', width: '150px', filter: true, value: (t) => t.status, render: (t) => <StatusPill label={t.status} tone={t.tone} /> },
    { key: 'windows', label: 'Access times', width: '150px', value: (t) => t.windows, render: (t) => t.windows },
    { key: 'since', label: 'Since', width: '96px', value: since, render: since },
  ];
  const sendInvite = () => {
    if (!fromDetail) return flow.goNext();
    const who = name.trim() || 'New tenant';
    setInvited((list) => [...list, { id: `invite-${list.length}`, name: who, unit: '—', status: 'Invite pending', tone: 'warning', windows: 'Not set yet', since: 'Sent today', mobileMeta: 'Invite pending · sent today · never expires' }]);
    setSentTo(who);
    setInviting(false);
  };
  const [sentTo, setSentTo] = useState<string | null>(null);
  const sentBanner = sentTo && (
    <Banner tone="success" title={`Invite sent to ${sentTo}`}>
      It shows as pending below until they accept. Invites never expire; revoke any time.
    </Banner>
  );
  // Review change: a property with no tenants (3315 E Fairmount Ave, vacant) says so
  const noTenants =
    shown.length === 0 ? (
    <StateBlock title="No tenants yet" body={`No one lives at ${p.short} right now (${p.mobileMeta}). Invite the next tenant when it’s ready.`} actionLabel={device === 'mobile' ? 'Invite a tenant' : undefined} onAction={device === 'mobile' ? () => setInviting(true) : undefined} />
    ) : null;

  const stateBlock = (rows: number) => {
    if (state === 'loading') {
      return (
        <div className="hc-c82-stack">
          {Array.from({ length: rows }, (_, i) => (
            <SkeletonCard key={i} label="Loading tenants" />
          ))}
        </div>
      );
    }
    if (state === 'empty') {
      return (
        <StateBlock
          title="No tenants yet"
          body="Invite the tenant so they can report issues and set access times."
          actionLabel="Get started"
          onAction={() => setInviting(true)}
        />
      );
    }
    if (state === 'error') {
      return (
        <StateBlock
          kind="error"
          title="Could not load tenants"
          body="Check your connection and try again. Your data is safe."
          actionLabel="Try again"
        />
      );
    }
    return null;
  };

  const inviteFields = (
    <>
      {/* Review change: placeholders for the blank form */}
      <Input label="Tenant name" required placeholder="e.g. Jordan Reyes" value={name} onValueChange={setName} />
      <Input label="Email or phone" required type="email" placeholder="name@example.com" value={contact} onValueChange={setContact} />
      {/* Review change: chosen on a calendar (was typed) */}
      <TextDatePicker label="Move-in date" value={moveIn} onValueChange={setMoveIn} years={[2020, 2030]} />
      <Checkbox label="Add a co-tenant (each adult is invited separately)" checked={coTenant} onChange={(e) => setCoTenant(e.target.checked)} />
      <p className="hc-small hc-muted">They will see: Plumbing, HVAC, Electrical, Appliances, Pests, Locks · status only · prior maintenance history.</p>
    </>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Tenants & access', onBack: back }}
        bottom={
          inviting ? (
            <BottomActions primaryLabel="Send invite" onPrimary={sendInvite} secondaryLabel="Cancel" onSecondary={() => setInviting(false)} />
          ) : (
            <BottomActions primaryLabel="Invite tenant" onPrimary={() => setInviting(true)} secondaryLabel={canMoveOut ? 'Move out a tenant' : undefined} onSecondary={canMoveOut ? moveOut : undefined} />
          )
        }
      >
        {/* Review change: no address line while the new landlord has no property */}
        {!noOwn && (
          <p className="hc-medium hc-muted">
            {p.address} · {p.units}
          </p>
        )}
        {sentBanner}
        {inviting ? (
          <section className="hc-c82-stack">
            <h2 className="hc-large-bold">Invite a tenant</h2>
            {inviteFields}
          </section>
        ) : (
          (stateBlock(3) ?? noTenants ?? (
            // Review change: the list now uses the shared DataTable's list layout (search, a Unit and Status filter, Sort by)
            <DataTable<Tenant>
              id="tenants-access-list"
              label="tenants"
              layout="list"
              rows={shown}
              rowKey={(t) => t.id}
              searchText={(t) => t.mobileMeta}
              columns={tenantColumns}
              renderList={(found) => (
                <div>
                  {found.map((t) => (
                    <ListRow key={t.id} title={t.unit === '—' ? t.name : `Unit ${t.unit} · ${t.name}`} description={t.mobileMeta} />
                  ))}
                </div>
              )}
            />
          ))
        )}
        <Banner tone="info" title="What tenants see">
          {SEES_BODY}
        </Banner>
      </MobileShell>
    );
  }

  return (
    <WebShell role="landlord" nav="portfolio">
      <div className="hc-web">
        <header className="hc-c82-web__head">
          <div className="hc-c82-web__title">
            <ConsoleBreadcrumb
              parent="Portfolio"
              parentTo={screenPath('C79')}
              trail={noOwn ? [] : [{ label: p.short, onClick: () => flow.go('C79', `?property=${p.id}`) }]}
              current="Tenants & access"
            />
            <h1 className="hc-h2">Property tenants and access</h1>
            {/* Review change: no address while the new landlord has no property */}
            <p className="hc-medium hc-muted">
              {noOwn ? 'Invites never expire (#158); revoke any time' : `${p.address} · ${p.units} · invites never expire (#158); revoke any time`}
            </p>
          </div>
          {canMoveOut && (
            <Button variant="secondary" onClick={moveOut}>
              Move out a tenant
            </Button>
          )}
        </header>
        <div className="hc-web__cols">
          <div className="hc-c82-web__main">
            {sentBanner}
            {stateBlock(3) ?? noTenants ?? (
              <>
                {/* Review change: the table now uses the shared DataTable (search, sort, a Unit and Status filter, columns
                    dragged into another order) */}
                <DataTable<Tenant>
                  id="tenants-access"
                  label="tenants"
                  rows={shown}
                  rowKey={(t) => t.id}
                  rowClassName={() => 'hc-c82-table__row'}
                  searchText={(t) => t.mobileMeta}
                  wrapClassName="hc-c82-table"
                  tableClassName="hc-c82-dt"
                  columns={tenantColumns}
                />
                {pendingId && !revoked && (
                  <div className="hc-c82-buttons">
                    <Button variant="secondary" onClick={() => setResent(true)}>
                      Resend invite
                    </Button>
                    <Button variant="destructive" onClick={() => setRevoked(true)}>
                      Revoke invite
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
          <aside className="hc-c82-web__side">
            <Card>
              <h2 className="hc-large-bold">Invite a tenant</h2>
              {inviteFields}
              <Button fullWidth onClick={sendInvite}>
                Send invite
              </Button>
            </Card>
          </aside>
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c82-fab" />
    </WebShell>
  );
}
