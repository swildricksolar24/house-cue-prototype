import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Button } from '../../../components/Button/Button';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { accountHomes, expiredHouseholdHome, homeowner, landlord, sampleInvites, type InviteRole } from '../../data/sample';
import { acceptInvite, clearNewAccount, declineInvite, setSignedInAs, useAccounts } from '../../prototype/accounts';
import { useCurrentHome } from '../../prototype/HomeContext';
import { screenPath } from '../../prototype/journeys';
import { playTenantAs } from '../../prototype/tenantInvite';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { WebCard } from './_onboarding';
import './_choose-account.css';
import { useCompanyName, withCompany } from '../../prototype/portfolio';
import { setManagedPlacement, useManagedPlacement } from '../../prototype/managedPlacement';
import { useMyAccounts } from '../../shells/AccountSwitcher';
import { FormDialog } from '../../shells/EditDialog';

/**
 * A row with no `open` is disabled (review change): no flow in the prototype yet, or access that has ended. `note`
 * says why (default "Not in the prototype yet"); `tag` is a status after the address, e.g. Expired.
 */
type Row = {
  id: string;
  address: string;
  meta: string;
  isNew?: boolean;
  open?: () => void;
  tag?: { label: string; tone: StatusTone };
  note?: string;
};
type Section = 'owned' | 'shared' | 'pro';
type Group = {
  id: string;
  role: InviteRole;
  /** Review change: Owned, Shared with you or Pro */
  section: Section;
  icon?: IconName;
  title: string;
  meta: string;
  isNew: boolean;
  rows: Row[];
  /** A link next to the account name, e.g. "Open portfolio" */
  action?: { label: string; onClick: () => void };
  /** Initials for the profile avatar: only on the signed-in person's own account */
  avatar?: string;
};

const ROLE_ICON: Record<InviteRole, IconName> = { homeowner: 'home', landlord: 'dashboard', tenant: 'home' };
// Review change: the sections, as in the account switcher
const SECTIONS: { id: Section; name: string; icon: IconName }[] = [
  { id: 'owned', name: 'Your Home', icon: 'home' },
  { id: 'shared', name: 'Shared with you', icon: 'users' },
  { id: 'pro', name: 'Pro', icon: 'service' },
];
const OWN_ACCOUNT = 'My own account (Shared with you)';

/**
 * Choose an account (review change, not in Figma; route /accounts): after accepting an invite and signing in, pick
 * where to go. Review change: it lists every property you can open, in a section per kind of account, then by account:
 * - Homeowner: your own homes (Marty McFly), then Household member: each home you joined by invite (Home, C08, on that
 *   home) and one whose access has expired (disabled, Expired tag, "Ask Linda for a new invite")
 * - Landlord: each portfolio you co-manage and its rentals (Portfolio dashboard, C79)
 * - Tenant: your rental (Tenant home, C84)
 * Review change: landlord and tenant invites waiting for you show in their section (who sent it, the portfolio or rental,
 * your role) with Decline / Accept invite; accepting adds the account to the list straight away (you're signed in),
 * tagged New; declining hides it for this visit.
 * What you just joined is tagged New. Also opened by Switch account (home switcher, phone-width menu, landlord / tenant
 * switchers). Web: centred card under the top bar, like Sign in. Mobile: full screen.
 */
export function ChooseAccount() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  // Review change: inactive properties aren't offered here (Properties lists them)
  const { activeHomes: homes, setHomeId } = useCurrentHome();
  const { joined, invites: homeownerInvites, newId, signedInAs } = useAccounts();
  // Review change: re-render when the business name changes (it appears in the landlord account and invites)
  useCompanyName();
  const isLandlord = signedInAs === 'landlord';
  const mine = useMyAccounts();
  const placement = useManagedPlacement();
  const myPros = mine.mine.filter((a) => a.kind === 'pro');
  // Review change: accepting the property manager invite asks where its properties go
  const [placing, setPlacing] = useState(false);
  // Review change: the signed-in person, shown at the top (Marty, or Biff after the landlord sign in / Landlord Demo)
  const me = isLandlord
    ? { first: landlord.firstName, last: landlord.lastName, email: landlord.email, role: `Landlord · owner of ${landlord.company}` }
    : { first: homeowner.firstName, last: homeowner.lastName, email: homeowner.email, role: 'Homeowner' };
  // Invites are Marty's (Biff sent the landlord one)
  const invites = isLandlord ? [] : homeownerInvites;
  const signOut = () => {
    setSignedInAs(null);
    navigate(screenPath('C39', 'homeowner'));
  };

  const go = (path: string, homeId?: string) => {
    clearNewAccount();
    if (homeId) setHomeId(homeId);
    navigate(path);
  };

  const toHome = (homeId: string) => () => go(screenPath('C08', 'homeowner'), homeId);
  const ownHomes = homes.filter((h) => accountHomes.some((a) => a.id === h.id));
  // Homes joined as a household member (also in the home switcher)
  const joinedHomes = homes.filter((h) => !accountHomes.some((a) => a.id === h.id));
  const expired = expiredHouseholdHome;

  // Review change: Biff (landlord demo) has one account, his own portfolio; each rental opens its screen or is disabled
  const landlordGroups: Group[] = [
    {
      id: 'biff-portfolio',
      role: 'landlord',
      section: 'owned',
      title: landlord.company,
      meta: 'Your portfolio · owner · 5 properties · 9 doors',
      isNew: false,
      action: { label: 'Open portfolio', onClick: () => go(screenPath('C79', 'landlord')) },
      rows: sampleInvites.landlord.properties.map((p) => {
        const screen = p.screen;
        return {
          id: `biff-${p.address}`,
          address: `${p.address}, ${p.city}`,
          meta: p.meta,
          open: screen ? () => go(screenPath(screen, 'landlord')) : undefined,
        };
      }),
    },
  ];

  const homeownerGroups: Group[] = [
    {
      id: 'own',
      role: 'homeowner',
      section: 'owned',
      // Review change: the person (name, avatar) moved to the "Signed in as" card at the top
      title: 'Your homes',
      meta: `${ownHomes.length} homes you own`,
      isNew: false,
      rows: ownHomes.map((h) => ({ id: h.id, address: `${h.address}, ${h.city}`, meta: h.meta, open: toHome(h.id) })),
    },
    // Review change: one Household member group: homes you joined by invite, then one whose access has expired
    {
      id: 'household',
      role: 'homeowner',
      section: 'shared',
      title: 'Homes shared with you',
      meta: 'Homes other owners invited you to, with your role',
      isNew: false,
      rows: [
        ...joinedHomes.map<Row>((h) => {
          const account = joined.find((a) => a.homeId === h.id);
          return {
            id: h.id,
            address: `${h.address}, ${h.city}`,
            meta: account?.title ?? h.meta,
            isNew: h.id === newId,
            open: toHome(h.id),
          };
        }),
        {
          id: expired.id,
          address: `${expired.address}, ${expired.city}`,
          meta: expired.meta,
          tag: { label: 'Expired', tone: 'danger' },
          note: expired.note,
        },
      ],
    },
    ...joined
      .filter((a) => a.role !== 'homeowner')
      .map<Group>((a) => {
        const managedBy = a.role === 'landlord' && placement && placement !== 'personal' ? myPros.find((p) => (p.added?.id ?? 'pro') === placement) : undefined;
        return {
          id: a.id,
          role: a.role,
          // Review change: the rentals you manage sit under the Pro business you picked, else under Shared with you
          section: managedBy ? 'pro' : 'shared',
          // Review change: joined accounts keep a copy of their name; show the saved business name instead
          title: a.role === 'landlord' ? withCompany(a.title) : 'Your rental',
          meta: managedBy ? `Property manager · managed by ${managedBy.name}` : withCompany(a.meta),
          isNew: a.id === newId,
          // The portfolio itself stays one click away (C79)
          action: a.role === 'landlord' ? { label: 'Open portfolio', onClick: () => go(screenPath('C79', 'landlord')) } : undefined,
          // Each property opens its own screen (C82 Tenants & access for 1418 E Roosevelt St, C84 for your rental); the
          // others have no flow yet and are disabled
          rows: sampleInvites[a.role].properties.map((p) => {
            const screen = p.screen;
            return {
              id: `${a.id}-${p.address}`,
              address: `${p.address}, ${p.city}`,
              meta: p.meta,
              open: screen
                ? () => {
                    // Review change: the rental Marty joined as a tenant (1418 E Roosevelt St, Unit A); the tenant screens greet him
                    if (a.role === 'tenant')
                      playTenantAs({ propertyId: 'roosevelt', tenantId: 'marty', name: `${homeowner.firstName} ${homeowner.lastName}`, email: homeowner.email, unit: 'A', short: '1418 E Roosevelt St', city: 'Phoenix' });
                    go(screenPath(screen, a.role));
                  }
                : undefined,
            };
          }),
        };
      }),
  ];
  // Review change: your Pro businesses, each one click away
  const proGroups: Group[] = myPros.map((p) => ({
    id: `pro-${p.id}`,
    role: 'landlord',
    section: 'pro',
    icon: 'service',
    title: p.name,
    meta: p.detail,
    isNew: false,
    action: { label: 'Open business', onClick: () => go(p.open()) },
    rows: [],
  }));
  const groups = [...(isLandlord ? landlordGroups : homeownerGroups), ...proGroups];

  // Review change: who's signed in, at the top of the page: avatar, name, email and role, a Signed in tag, Sign out
  const signedIn = (
    <section className="hc-choose-account__me" aria-label="Signed in">
      <span className="hc-choose-account__avatar" aria-hidden>
        {me.first[0]}
        {me.last[0]}
      </span>
      <div className="hc-choose-account__me-text">
        <p className="hc-small hc-muted">Signed in as</p>
        <p className="hc-medium-semibold">
          {me.first} {me.last}
        </p>
        <p className="hc-small hc-muted">
          {me.email} · {me.role}
        </p>
      </div>
      <StatusPill label="Signed in" tone="success" />
      <Button variant="link" size="small" onClick={signOut}>
        Sign out
      </Button>
    </section>
  );

  // Review change: Owned, Shared with you (and invites waiting) and Pro, as in the account switcher; an empty one isn't shown
  const list = SECTIONS.filter((s) => groups.some((g) => g.section === s.id) || (s.id === 'shared' && invites.length > 0)).map((s) => (
    <section key={s.id} className="hc-choose-account__role" aria-labelledby={`hc-choose-account-${s.id}`}>
      <h2 id={`hc-choose-account-${s.id}`} className="hc-h4 hc-choose-account__role-title">
        <Icon name={s.icon} size={20} />
        {s.name}
      </h2>
      {groups.filter((g) => g.section === s.id).map(renderGroup)}
      {s.id === 'shared' && invites.map(renderInvite)}
    </section>
  ));
  const placeDialog = placing && (
    <FormDialog
      title="Where should these properties go?"
      description={`You’re accepting ${sampleInvites.landlord.from}’s invite to be the property manager of ${sampleInvites.landlord.place}. Keep the properties under your own account, or under your property management business on HouseCue.${myPros.length ? '' : ' To keep them under a business, add it first with Add Pro Account in the account menu.'}`}
      fields={[{ key: 'where', label: 'Put Them Under', field: { kind: 'select', options: [OWN_ACCOUNT, ...myPros.map((p) => p.name)] }, otherField: false }]}
      values={{ where: OWN_ACCOUNT }}
      submitLabel="Accept invite"
      countsAsEdit={false}
      width="wide"
      onSave={(v) => {
        const pro = myPros.find((p) => p.name === v.where);
        setManagedPlacement(pro ? (pro.added?.id ?? 'pro') : 'personal');
        acceptInvite('landlord');
        setPlacing(false);
      }}
      onCancel={() => setPlacing(false)}
    />
  );

  function renderInvite(role: InviteRole) {
    const invite = sampleInvites[role];
    const titleId = `hc-choose-account-invite-${role}`;
    return (
      <div key={`invite-${role}`} className="hc-choose-account__invite" role="group" aria-labelledby={titleId}>
        <div className="hc-choose-account__invite-head">
          <span className="hc-choose-account__icon" aria-hidden>
            <Icon name="email" size={20} />
          </span>
          <div className="hc-choose-account__group-name">
            <div className="hc-choose-account__group-title">
              <h3 id={titleId} className="hc-medium-semibold">
                {invite.place}
              </h3>
              <StatusPill label="Invite" tone="info" />
            </div>
            <p className="hc-small hc-muted">
              From {invite.from} · your role: {invite.roleLabel}
            </p>
          </div>
        </div>
        <p className="hc-small">{invite.description}</p>
        <div className="hc-choose-account__invite-actions">
          <Button variant="secondary" size="small" onClick={() => declineInvite(role)}>
            Decline
          </Button>
          <Button size="small" onClick={() => (role === 'landlord' ? setPlacing(true) : acceptInvite(role))}>
            Accept invite
          </Button>
        </div>
      </div>
    );
  }

  function renderGroup(g: Group) {
    const headingId = `hc-choose-account-${g.id}`;
    return (
      <div key={g.id} className="hc-choose-account__group" role="group" aria-labelledby={headingId}>
        <div className="hc-choose-account__group-head">
          {/* Review change: profile avatar (initials) next to the person who's signed in */}
          {g.avatar && (
            <span className="hc-choose-account__avatar" aria-hidden>
              {g.avatar}
            </span>
          )}
          <div className="hc-choose-account__group-name">
            <div className="hc-choose-account__group-title">
              <h3 id={headingId} className="hc-medium-semibold">
                {g.title}
              </h3>
              {g.isNew && <StatusPill label="New" tone="success" />}
            </div>
            <p className="hc-small hc-muted">{g.meta}</p>
          </div>
          {g.action && (
            <Button variant="link" size="small" className="hc-choose-account__action" onClick={g.action.onClick}>
              {g.action.label}
            </Button>
          )}
        </div>
        <ul className="hc-choose-account__list">
          {g.rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={['hc-choose-account__item', !r.open && 'is-disabled'].filter(Boolean).join(' ')}
                onClick={r.open}
                disabled={!r.open}
                title={r.open ? undefined : (r.note ?? 'Not in the prototype yet')}
              >
                <span className="hc-choose-account__icon" aria-hidden>
                  <Icon name={g.icon ?? ROLE_ICON[g.role]} size={20} />
                </span>
                <span className="hc-choose-account__text">
                  <span className="hc-medium-semibold">
                    {r.address}
                    {r.isNew && <StatusPill label="New" tone="success" className="hc-choose-account__new" />}
                    {r.tag && <StatusPill label={r.tag.label} tone={r.tag.tone} className="hc-choose-account__new" />}
                  </span>
                  <span className="hc-small hc-muted">
                    {r.meta}
                    {!r.open && ` · ${r.note ?? 'Not in the prototype yet'}`}
                  </span>
                </span>
                {r.open && (
                  <svg className="hc-choose-account__chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const intro = 'Every home and property you can open. You can switch anytime from your home menu.';

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Choose an account', showBack: false }} className="hc-onb-mobile hc-choose-account">
        {signedIn}
        <h1 className="hc-h3">Where do you want to go?</h1>
        <p className="hc-medium hc-muted">{intro}</p>
        {list}
        {placeDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web hc-choose-account">
      <WebCard>
        {signedIn}
        <h1 className="hc-h2">Choose an account</h1>
        <p className="hc-large hc-muted">{intro}</p>
        {list}
        {placeDialog}
      </WebCard>
    </WebShell>
  );
}
