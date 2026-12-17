import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Select } from '../../../components/Select/Select';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { homeowner } from '../../data/sample';
import { logActivity } from '../../prototype/activityLog';
import { useCurrentHome } from '../../prototype/HomeContext';
import { newHomeowner, useNewUser, useNewUserState } from '../../prototype/newUser';
import { getHomeRole, usePropertiesChanged } from '../../prototype/properties';
import {
  getPeople,
  removeAllPeople,
  ROLE_PERMS,
  savePeople,
  SHARE_ROLES,
  SPEND_LIMITS,
  usePeopleChanged,
  type Perms,
  type Person,
  type ShareRole,
} from '../../prototype/propertyPeople';
import { endAllTenants, getRental, isLongTermRental, updateRental, useRentalsChanged } from '../../prototype/rentals';
import { TenantInviteDialog, vacantUnits } from './_rental-setup';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useEmbedded } from '../../shells/Embedded';
import { FormDialog } from '../../shells/EditDialog';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { LeaveDialog } from './_property-status-dialogs';
import { propertiesPath } from './_home-links';
import './C35-household-and-caregiver-access.css';

type Role = 'Owner' | ShareRole;

/** A row of the list: the owner, a person the property is shared with, or a tenant of one of its units */
type Member = {
  id: string;
  name: string;
  lastName: string;
  email: string;
  role: Role;
  icon: IconName;
  owner?: boolean;
  invited?: boolean;
  invitedOn?: string;
  /** Tenants: their unit */
  unitId?: string;
  unitName?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What each role can do, for the row's second line */
const ACCESS: Record<Role, string> = {
  Owner: 'full access',
  'Co-owner': 'full access, including payment',
  Caregiver: 'books and approves work up to their limit',
  'Property manager': 'books and approves work, sees documents',
  Tenant: 'reports issues and follows repairs',
};

const describe = (m: Member) => {
  if (m.invited) return { meta: `${m.role}${m.unitName ? ` · ${m.unitName}` : ''} · invite sent ${m.invitedOn ?? 'today'} · valid until accepted or revoked`, pill: 'Invited' };
  return { meta: `${m.role}${m.unitName ? ` · ${m.unitName}` : ''} · ${ACCESS[m.role]}`, pill: m.role };
};

const PERM_ROWS: { key: Exclude<keyof Perms, 'spend'>; title: string; description: string }[] = [
  { key: 'book', title: 'Book pros', description: 'Bookings need your OK when off' },
  { key: 'pay', title: 'Pay', description: 'Use this home’s payment methods' },
  { key: 'approve', title: 'Approve agent actions', description: 'Approve what the agent proposes' },
  { key: 'documents', title: 'See documents and valuables', description: 'Receipts, warranties, contents' },
  { key: 'contact', title: 'Be the contact for visits', description: 'Pros see first name and phone during the project' },
];

const ROLE_NOTE: Record<Exclude<ShareRole, 'Tenant'>, string> = {
  'Co-owner': 'Co-owners can do everything you can, except change your plan.',
  Caregiver: 'Caregivers book and approve work up to their spend limit. They can’t share or remove the property.',
  'Property manager':
    'They choose whether the property goes under their own HouseCue account or their property management business on HouseCue.',
};

/**
 * One dialog per person (Edit at the right of their row): their details, role and permissions (the five switches and
 * Spend limit), plus "Remove <name>". The same dialog invites someone ("Invite someone"). Review change: the roles are
 * Co-owner, Caregiver and Property manager (a long-term rental's tenants are invited to a vacant unit with Invite Tenant); a new role's permissions
 * start from that role's (prototype/propertyPeople.ts ROLE_PERMS) unless you change a switch. Checks: a name, an email
 * in the right format that isn't already on this property, and a role.
 */
function MemberDialog({
  mode = 'edit',
  member,
  perms,
  address,
  takenEmails,
  onSave,
  onRemove,
  onCancel,
}: {
  mode?: 'edit' | 'invite';
  member: Member;
  perms?: Perms;
  address: string;
  takenEmails: string[];
  onSave: (m: Member, perms: Perms) => void;
  onRemove?: () => void;
  onCancel: () => void;
}) {
  const invite = mode === 'invite';
  const [draft, setDraft] = useState<Perms | undefined>(perms);
  const [touched, setTouched] = useState(false);
  const full = `${member.name} ${member.lastName}`;
  const change = (next: Partial<Perms>) => {
    setTouched(true);
    setDraft((d) => (d ? { ...d, ...next } : d));
  };
  return (
    <FormDialog
      width="wide"
      title={invite ? 'Invite someone' : `Edit ${full}`}
      description={
        invite
          ? `They’ll get an email to join ${address}. They can leave anytime, and you can change their role or remove them.`
          : `${member.name}’s details and what they can do at ${address}.`
      }
      submitLabel={invite ? 'Send invite' : 'Save'}
      fields={[
        { key: 'fullName', label: 'Full name', field: { kind: 'text', placeholder: 'First and last name' } },
        {
          key: 'email',
          label: 'Email',
          field: { kind: 'email', placeholder: 'name@example.com' },
          validate: (v) =>
            !EMAIL.test(v) ? 'Enter an email like name@example.com.' : takenEmails.includes(v.toLowerCase()) ? 'This email is already on this property.' : undefined,
        },
        { key: 'role', label: 'Role', field: { kind: 'select' as const, options: SHARE_ROLES }, otherField: false },
      ]}
      values={invite ? { fullName: '', email: '', role: '' } : { fullName: full, email: member.email, role: member.role }}
      onSave={(v) => {
        const [first, ...rest] = v.fullName.trim().split(/\s+/);
        const role = v.role as Exclude<ShareRole, 'Tenant'>;
        // A new role starts with that role's permissions, unless a switch was changed here
        const p = !touched && role !== member.role ? ROLE_PERMS[role] : (draft ?? ROLE_PERMS[role]);
        onSave({ ...member, name: first, lastName: rest.join(' '), email: v.email, role }, p);
      }}
      onCancel={onCancel}
      extraAction={invite || !onRemove ? undefined : { label: `Remove ${member.name}`, onClick: onRemove }}
      after={
        draft && (
          <div className="hc-c35-dialog-perms">
            <h3 className="hc-large-bold">Permissions</h3>
            <p className="hc-small hc-muted">
              {invite || member.role === 'Owner' || member.role === 'Tenant'
                ? 'They start with the permissions of the role you pick. A property manager chooses whether the property goes under their own account or their property management business on HouseCue.'
                : ROLE_NOTE[member.role]}
            </p>
            <div>
              {PERM_ROWS.map((r) => (
                <SettingRow key={r.key} title={r.title} description={r.description} checked={draft[r.key]} onCheckedChange={(on) => change({ [r.key]: on })} />
              ))}
            </div>
            <Select
              label="Spend limit"
              helper="Spending above the limit always needs your OK."
              placeholder=""
              options={SPEND_LIMITS.map((o) => ({ value: o, label: o }))}
              value={draft.spend}
              onValueChange={(v) => change({ spend: v })}
            />
          </div>
        )
      }
    />
  );
}

/**
 * C35 Household and caregiver access — Figma mobile 218:18093, web 218:18710 (J1 Household & access step 1).
 * Review change: People and access, per property: the people the current property is shared with
 * (prototype/propertyPeople.ts) and, on a Long-Term Rental, its tenants (prototype/rentals.ts), in one list. Also the
 * property page's People tab (C95, embedded). The owner invites, edits, removes, or turns sharing off (everyone goes,
 * tenants too); while the property is inactive nobody can be invited. On a property shared with you, you see your role
 * and Leave This Property instead.
 */
export default function HouseholdAndCaregiverAccess(_: ScreenProps) {
  const { device, screenState: rawState, setScreenState } = usePrototype();
  const screenState = useNewUserState(rawState, ['homeowner']);
  const embedded = useEmbedded();
  const navigate = useNavigate();
  const { home, inactive } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  usePeopleChanged();
  useRentalsChanged();
  usePropertiesChanged();
  const address = home.address;
  const off = !!inactive[home.id];
  const myRole = getHomeRole(fresh, home);
  const mine = myRole === 'Owner';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  // Review change: a long-term rental's tenants are invited here, to a vacant unit (units are on Details)
  const [invitingTenant, setInvitingTenant] = useState<{ unitId?: string } | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const me = fresh ? newHomeowner() : homeowner;
  const people = getPeople(fresh, home.id);
  const tenants: Member[] = isLongTermRental(fresh, home.id)
    ? getRental(fresh, home.id).units.flatMap((u) => {
        if (!u.tenant) return [];
        const [name, ...rest] = u.tenant.name.split(' ');
        return [{ id: `tenant-${u.id}`, name, lastName: rest.join(' '), email: u.tenant.email, role: 'Tenant' as const, icon: 'home' as const, invited: u.tenant.invited, invitedOn: u.tenant.since, unitId: u.id, unitName: u.name }];
      })
    : [];
  const others: Member[] = [...people.map((p): Member => ({ ...p, icon: 'users' })), ...tenants];
  const vacant = mine && !off ? vacantUnits(fresh, home.id) : [];
  const tenantDialog = invitingTenant && (
    <TenantInviteDialog
      fresh={fresh}
      unitId={invitingTenant.unitId}
      onDone={(name) => {
        setNote(`Invite sent to ${name}`);
        setInvitingTenant(null);
      }}
      onCancel={() => setInvitingTenant(null)}
    />
  );
  const list: Member[] = [{ id: 'me', name: me.firstName, lastName: me.lastName, email: me.email, role: 'Owner', icon: 'account', owner: true }, ...others];
  const editing = others.find((m) => m.id === editingId);
  const emailsOf = (exceptId?: string) => list.filter((m) => m.id !== exceptId).map((m) => m.email.toLowerCase());
  const save = (next: Person[], done: string, activity: string) => {
    savePeople(fresh, home.id, next);
    setNote(done);
    logActivity({ category: 'home', title: activity, detail: address });
  };
  const invite = () => setInviting(true);

  const inviteDialog = inviting && (
    <MemberDialog
      mode="invite"
      member={{ id: 'new', name: '', lastName: '', email: '', role: 'Caregiver', icon: 'users' }}
      perms={ROLE_PERMS.Caregiver}
      address={address}
      takenEmails={emailsOf()}
      onSave={(m, p) => {
        const person: Person = { id: `invite-${Date.now()}`, name: m.name, lastName: m.lastName, email: m.email, role: m.role as Person['role'], perms: p, invited: true, invitedOn: 'today' };
        save([...people, person], `Invite sent to ${m.name}`, `Shared a property with a ${m.role.toLowerCase()}`);
        setInviting(false);
      }}
      onCancel={() => setInviting(false)}
    />
  );

  const memberDialog =
    editing &&
    (editing.role === 'Tenant' ? (
      <FormDialog
        title={editing.invited ? `Cancel ${editing.name}’s invite?` : `End ${editing.name} ${editing.lastName}’s access?`}
        description={`${editing.name} is the tenant of ${editing.unitName}. They can no longer report issues or see the property in HouseCue. Their past requests stay in your records.`}
        fields={[]}
        values={{}}
        submitLabel={editing.invited ? 'Cancel Invite' : 'End Access'}
        cancelLabel="Keep"
        submitVariant="destructive"
        countsAsEdit={false}
        onSave={() => {
          updateRental(fresh, home.id, (r) => ({ ...r, units: r.units.map((u) => (u.id === editing.unitId ? { id: u.id, name: u.name, note: 'Tenant access ended' } : u)) }));
          setNote(`${editing.name}’s access ended`);
          logActivity({ category: 'home', title: 'Ended a tenant’s access', detail: address });
          setEditingId(null);
        }}
        onCancel={() => setEditingId(null)}
      />
    ) : (
      <MemberDialog
        member={editing}
        perms={people.find((p) => p.id === editing.id)?.perms}
        address={address}
        takenEmails={emailsOf(editing.id)}
        onSave={(m, p) => {
          save(
            people.map((x) => (x.id === m.id ? { ...x, name: m.name, lastName: m.lastName, email: m.email, role: m.role as Person['role'], perms: p } : x)),
            `${m.name}’s access saved`,
            'Changed someone’s access to a property',
          );
          setEditingId(null);
        }}
        onRemove={() => {
          save(people.filter((x) => x.id !== editing.id), `${editing.name} removed`, 'Removed someone from a property');
          setEditingId(null);
        }}
        onCancel={() => setEditingId(null)}
      />
    ));

  const turnOffDialog = turningOff && (
    <FormDialog
      title="Turn off sharing?"
      description={`Everyone but you loses access to ${address}: ${others.map((m) => `${m.name} ${m.lastName}`).join(', ')}. You can invite people again anytime.`}
      fields={[]}
      values={{}}
      submitLabel="Turn Off Sharing"
      submitVariant="destructive"
      countsAsEdit={false}
      width="wide"
      onSave={() => {
        removeAllPeople(fresh, home.id);
        endAllTenants(fresh, home.id);
        setNote('Sharing turned off: only you have access now');
        logActivity({ category: 'home', title: 'Turned off sharing', detail: address });
        setTurningOff(false);
      }}
      onCancel={() => setTurningOff(false)}
    />
  );

  const rows = (
    <div className="hc-c35-members">
      {list.map((m) => {
        const { meta, pill } = describe(m);
        const full = `${m.name} ${m.lastName}`.trim();
        return (
          <div key={m.id} className="hc-c35-member-row">
            <div className="hc-c35-member">
              <span className="hc-c35-member__icon">
                <Icon name={m.icon} size={24} />
              </span>
              <span className="hc-c35-member__text">
                <span className="hc-c35-member__name">
                  <span className="hc-medium-semibold">{m.owner ? `${full} (you)` : full}</span>
                  <StatusPill label={pill} />
                </span>
                <span className="hc-small hc-muted">{meta}</span>
              </span>
            </div>
            {!m.owner && (
              <Button
                variant="tertiary"
                size="small"
                icon={m.role === 'Tenant' ? 'close' : 'edit'}
                className="hc-c35-member__edit"
                onClick={() => setEditingId(m.id)}
                title={m.role === 'Tenant' ? 'End access' : 'Edit'}
                aria-label={m.role === 'Tenant' ? `End ${full}’s access` : `Edit ${full} and their permissions`}
              />
            )}
          </div>
        );
      })}
      {/* Review change: a long-term rental's vacant units, each with Invite Tenant */}
      {vacant.map((u) => (
        <div key={`vacant-${u.id}`} className="hc-c35-member-row">
          <div className="hc-c35-member">
            <span className="hc-c35-member__icon">
              <Icon name="home" size={24} />
            </span>
            <span className="hc-c35-member__text">
              <span className="hc-c35-member__name">
                <span className="hc-medium-semibold">{u.name}</span>
                <StatusPill label="Vacant" />
              </span>
              <span className="hc-small hc-muted">{u.note ?? 'No tenant yet'}</span>
            </span>
          </div>
          <Button variant="secondary" size="small" onClick={() => setInvitingTenant({ unitId: u.id })}>
            Invite Tenant
          </Button>
        </div>
      ))}
    </div>
  );

  const loading = (
    <div className="hc-c35-stack" aria-busy>
      <SkeletonCard label="Loading people" />
      <SkeletonCard label="Loading people" />
    </div>
  );

  const nobody = others.length === 0 && (screenState === 'default' || (screenState === 'empty' && fresh));
  const stateBlock =
    screenState === 'empty' && !fresh ? (
      <StateBlock title="Only you so far" body="Share this property with a co-owner, a caregiver or a property manager." actionLabel="Invite someone" onAction={invite} />
    ) : screenState === 'error' ? (
      <StateBlock kind="error" title="Couldn’t load the people on this property" body="Check your connection and try again. Nothing was lost." onAction={() => setScreenState('default')} />
    ) : screenState === 'loading' ? (
      loading
    ) : null;

  const hint = (
    <p className="hc-small hc-muted">
      {off
        ? 'Sharing is off while this property is inactive.'
        : nobody
          ? 'Only you have access. Invite a co-owner, a caregiver or a property manager.'
          : 'Use Edit to change someone’s role or what they can do.'}
    </p>
  );
  const status = note && (
    <p className="hc-small hc-c35-note" role="status">
      <Icon name="success" size={16} /> {note}
    </p>
  );
  const inviteButton = (
    <Button onClick={invite} disabled={off} fullWidth={device === 'mobile'}>
      Invite someone
    </Button>
  );
  const turnOffButton = others.length > 0 && (
    <Button variant="secondary" onClick={() => setTurningOff(true)} fullWidth={device === 'mobile'}>
      Turn Off Sharing
    </Button>
  );

  // A property shared with you: your role and Leave, no list to manage
  const sharedWithMe = (
    <Card padding="large" gap={2}>
      <h2 className="hc-large-bold">You’re a {myRole.toLowerCase()} here</h2>
      <p className="hc-medium hc-muted">
        {address} is shared with you by its owner. Only the owner can invite or remove people. You can leave anytime; to come back, you’d need a new invite.
      </p>
      <div>
        <Button variant="destructive" onClick={() => setLeaving(true)}>
          Leave This Property
        </Button>
      </div>
    </Card>
  );
  const leaveDialog = leaving && (
    <LeaveDialog
      fresh={fresh}
      target={{ id: home.id, name: address, address }}
      role={myRole}
      onDone={() => navigate(`${propertiesPath()}?removed=${encodeURIComponent(address)}`)}
      onCancel={() => setLeaving(false)}
    />
  );

  const body = !mine ? (
    sharedWithMe
  ) : (
    <>
      {status}
      {stateBlock ?? rows}
      {!stateBlock && hint}
    </>
  );
  const dialogs = (
    <>
      {memberDialog}
      {inviteDialog}
      {tenantDialog}
      {turnOffDialog}
      {leaveDialog}
    </>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'People' }} tab="account">
        {body}
        {mine && inviteButton}
        {mine && turnOffButton}
        {dialogs}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="account">
      <div className="hc-web">
        {mine && (
          <header className="hc-c35-web__head">
            {embedded ? <span className="hc-c35-web__spacer" /> : <h1 className="hc-h2">People and access</h1>}
            {turnOffButton}
            {inviteButton}
          </header>
        )}
        {mine ? (
          <Card className="hc-c35-web__main" padding="large" gap={1}>
            <h2 className="hc-large-bold">People at {address}</h2>
            {body}
          </Card>
        ) : (
          body
        )}
      </div>
      {dialogs}
    </WebShell>
  );
}
