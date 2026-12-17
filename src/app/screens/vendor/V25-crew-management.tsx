import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Select } from '../../../components/Select/Select';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { getTechQuoteLimit, PRO_PERM_ROWS, ROLE_PRO_PERMS, setTechQuoteLimit, TECH_QUOTE_LIMITS, useProTeamChanged, type ProPerms } from '../../prototype/proTeam';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, proSetupDone, ProTable, useProFrom } from './_pro-signup';
import { NEW_PEOPLE } from '../../prototype/newUser';
import { useDemoActions } from '../../prototype/DemoTools';
import './V25-crew-management.css';

type Role = 'Owner' | 'Office' | 'Technician';
type Member = { id: string; name: string; role: Role; background: string; jobs: string; phone: string; perms?: ProPerms };
const permsOf = (m: Member) => m.perms ?? ROLE_PRO_PERMS[m.role];
const limitLabel = (n: number) => (n ? `Up to $${n.toLocaleString('en-US')}` : 'Office reviews every quote');

/** As drawn. Review change: Ana's invite is dated Nov 14 (Figma: Jan 6, after the prototype's Nov 18) */
const TEAM: Member[] = [
  { id: 'maria', name: 'Maria Lopez', role: 'Owner', background: 'Clear', jobs: '—', phone: 'Everything, including payouts' },
  { id: 'jon', name: 'Jon Reyes', role: 'Technician', background: 'Clear', jobs: '3 this week', phone: 'Background check clear · 3 jobs this week' },
  { id: 'ana', name: 'Ana Diaz', role: 'Office', background: 'Not required', jobs: 'Invite sent', phone: 'Invite sent Nov 14' },
];

const ROLE_HELP: Record<Exclude<Role, 'Owner'>, string> = {
  Technician: 'Technicians see only jobs assigned to them, check in, upload quotes and invoices from the field, and complete them.',
  Office: 'Office staff handle quotes, schedule and messages. They don’t see payouts.',
};
const ROLE_OPTIONS = [
  { value: 'Technician', label: 'Technician' },
  { value: 'Office', label: 'Office' },
];

/**
 * V25 Crew management — Figma J2 mobile 217:14039, web 217:15939 (W3 masters 211:56283 / 211:56284; section 74:979). P2,
 * Wave 3, under Account as drawn (Account active): breadcrumb "Account / Crew management" and the phone's back go to
 * Settings (V24). Web: "Crew management", a Name / Role / Background / Jobs table, Invite a team member, the Invite card
 * (Phone or email, Role, the role's note, Send invite) and the removal note. Phone: "Team", a row per member, Roles
 * (Office / Technician), Invite a team member.
 * The note's key states: Invite (sends; the new person shows as "Invite sent"); role change and remove (not drawn:
 * pick a member's name for their panel: Role, Assign jobs, Remove from team with a confirm; removing reassigns their
 * open jobs and ends access, copy from the note and the drawn removal note; a pending invite can be cancelled).
 * Assign job (V12) has no screen yet: disabled.
 * Review changes: the invite example uses the pro's own domain (tech@copperwickpipe.example; Figma: sonoranpipe);
 * Ana's invite date (see TEAM); Office gets its own role note (the phone's "Quotes, schedule, messages"); on the phone
 * Invite a team member opens the invite form in place. Open question in the note (technician background checks:
 * required or owner decides) not decided here. States: ?state=invite (the invite form open on the phone).
 * Review change: each member's panel has their permissions (send quotes, send invoices, manage the schedule, see
 * payouts, manage the team, change business settings), set from their role and changeable one by one
 * (prototype/proTeam.ts); a role change starts them over from the new role's. And Technicians' quotes: up to what
 * amount a quote a technician uploads from the field (V12) goes straight to the homeowner; above it, the office
 * reviews it first.
 */
export default function CrewManagement(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const settings = `${screenPath('V24', 'pro')}${keep}`;

  // Review change: a new pro (prototype/newUser.ts) has a crew of one: themselves, as the owner
  const fresh = inProSetup();
  const [team, setTeam] = useState<Member[]>(() =>
    fresh
      ? [
          {
            id: 'owner',
            name: `${NEW_PEOPLE.pro.firstName} ${NEW_PEOPLE.pro.lastName}`,
            role: 'Owner',
            background: proSetupDone().includes('V03') ? 'In progress' : 'Not started',
            jobs: '—',
            phone: 'Everything, including payouts',
          },
        ]
      : TEAM,
  );
  // Review change: the invite starts blank for everyone (no contact, no role picked; the drawn answers as placeholders);
  // the drawn answers are the helper menu's Pro Demo fill-in
  const [contact, setContact] = useState('');
  const [role, setRole] = useState<Exclude<Role, 'Owner'> | ''>('');
  const [inviting, setInviting] = useState((screenState as string) === 'invite');
  // The invite form is always on the web page; on the phone once Invite a team member opens it
  useDemoActions(
    !mobile || inviting
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              setContact('tech@copperwickpipe.example');
              setRole('Technician');
            },
          },
        ]
      : [],
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);

  const member = team.find((m) => m.id === selected) ?? null;
  useProTeamChanged();
  const techLimit = getTechQuoteLimit();
  const setPerm = (m: Member, key: keyof ProPerms, on: boolean) =>
    setTeam((t) => t.map((x) => (x.id === m.id ? { ...x, perms: { ...permsOf(x), [key]: on } } : x)));
  const limitCard = (
    <ProCard title="Technicians’ quotes">
      <Select
        label="Send to the homeowner without review"
        placeholder=""
        options={TECH_QUOTE_LIMITS.map((n) => ({ value: String(n), label: limitLabel(n) }))}
        value={String(techLimit)}
        onValueChange={(v) => {
          setTechQuoteLimit(Number(v));
          setNotice({ title: 'Technicians’ quotes saved', body: Number(v) ? `Quotes up to $${Number(v).toLocaleString('en-US')} go straight to the homeowner; above that, the office reviews them.` : 'The office reviews every quote a technician uploads.' });
        }}
      />
      <p className="hc-small hc-muted">For quotes your technicians upload from a job. Above this amount, office staff review the quote before it goes out.</p>
    </ProCard>
  );

  const sendInvite = () => {
    const who = contact.trim();
    if (!who || !role) return;
    setTeam((t) => [
      ...t,
      { id: `invite-${t.length}`, name: who, role, background: role === 'Office' ? 'Not required' : 'Pending', jobs: 'Invite sent', phone: 'Invite sent today' },
    ]);
    setNotice({ title: `Invite sent to ${who}`, body: `They join as ${role === 'Office' ? 'office staff' : 'a technician'} once they accept.` });
    setContact('');
    setInviting(false);
  };

  const changeRole = (m: Member, r: Exclude<Role, 'Owner'>) => {
    setTeam((t) => t.map((x) => (x.id === m.id ? { ...x, role: r, perms: ROLE_PRO_PERMS[r] } : x)));
    setNotice({ title: `${m.name} is now ${r === 'Office' ? 'office staff' : 'a technician'}`, body: ROLE_HELP[r] });
  };

  const remove = (m: Member) => {
    const pending = m.jobs === 'Invite sent';
    setTeam((t) => t.filter((x) => x.id !== m.id));
    setSelected(null);
    setConfirmRemove(false);
    setNotice(
      pending
        ? { title: `Invite to ${m.name} cancelled`, body: 'The invite link no longer works.' }
        : { title: `${m.name} removed`, body: 'Their open jobs went back to you to reassign, and their access ended.' },
    );
  };

  const noticeBanner = notice && (
    <Banner tone="success" title={notice.title}>
      {notice.body}
    </Banner>
  );

  const inviteForm = (
    <>
      <Input label="Phone or email" required placeholder="e.g. tech@yourbusiness.com" value={contact} onValueChange={setContact} />
      <Select
        label="Role" required
        placeholder="Choose a role"
        options={ROLE_OPTIONS}
        value={role}
        onValueChange={(v) => setRole(v as Exclude<Role, 'Owner'>)}
      />
      {role && <p className="hc-small hc-muted">{ROLE_HELP[role]}</p>}
      <div className="hc-pro-buttons">
        <Button disabled={!contact.trim() || !role} onClick={sendInvite}>
          Send invite
        </Button>
        {mobile && (
          <Button variant="secondary" onClick={() => setInviting(false)}>
            Cancel
          </Button>
        )}
      </div>
    </>
  );

  // A member's panel: role change, assign jobs, remove (not drawn)
  const memberPanel = member && (
    <ProCard title={member.name}>
      {member.role === 'Owner' ? (
        <p className="hc-medium">Owner · everything, including payouts. The owner can’t be removed.</p>
      ) : (
        <>
          <Select
            label="Role"
            options={ROLE_OPTIONS}
            value={member.role}
            onValueChange={(v) => changeRole(member, v as Exclude<Role, 'Owner'>)}
          />
          <div className="hc-v25-perms">
            <h3 className="hc-medium-semibold">Permissions</h3>
            {PRO_PERM_ROWS.map((r) => (
              <SettingRow
                key={r.key}
                title={r.title}
                description={r.description}
                checked={permsOf(member)[r.key]}
                onCheckedChange={(on) => setPerm(member, r.key, on)}
              />
            ))}
          </div>
          {confirmRemove ? (
            <>
              <Banner tone="warning" title={member.jobs === 'Invite sent' ? `Cancel the invite to ${member.name}?` : `Remove ${member.name}?`}>
                {member.jobs === 'Invite sent'
                  ? 'They won’t be able to join with this invite.'
                  : member.role === 'Technician'
                    ? 'Removing a technician reassigns their open jobs and ends access at once.'
                    : 'Removing office staff ends their access at once.'}
              </Banner>
              <div className="hc-pro-buttons">
                <Button variant="destructive" onClick={() => remove(member)}>
                  {member.jobs === 'Invite sent' ? 'Cancel invite' : 'Remove from team'}
                </Button>
                <Button variant="secondary" onClick={() => setConfirmRemove(false)}>
                  Keep
                </Button>
              </div>
            </>
          ) : (
            <div className="hc-pro-buttons">
              {member.role === 'Technician' && member.jobs !== 'Invite sent' && (
                // Review change: opens the job detail (V12), where a job is assigned to a technician
                <Button variant="secondary" onClick={() => navigate(`${screenPath('V12', 'pro')}?${from ? `from=${from}&` : ''}job=water-heater`)}>
                  Assign jobs
                </Button>
              )}
              <Button variant="secondary" onClick={() => setConfirmRemove(true)}>
                {member.jobs === 'Invite sent' ? 'Cancel invite' : 'Remove from team'}
              </Button>
            </div>
          )}
        </>
      )}
    </ProCard>
  );

  const pick = (id: string) => {
    setSelected((s) => (s === id ? null : id));
    setConfirmRemove(false);
  };

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle="Team" onBack={() => navigate(settings)}>
        <h1 className="hc-visually-hidden">Crew management</h1>
        {noticeBanner}
        <div className="hc-v25-rows">
          {team.map((m) => (
            <button key={m.id} type="button" className="hc-pro-row-link hc-v25-row-button" aria-expanded={selected === m.id} onClick={() => pick(m.id)}>
              <ListRow icon="account" title={`${m.name} · ${m.role}`} description={m.phone} />
            </button>
          ))}
        </div>
        {memberPanel}
        <ProCard title="Roles">
          <ProKeyValues
            rows={[
              { key: 'Office', value: 'Quotes, invoices, schedule, messages' },
              { key: 'Technician', value: 'Assigned jobs; uploads quotes and invoices' },
            ]}
          />
        </ProCard>
        {limitCard}
        {inviting ? (
          <ProCard title="Invite">{inviteForm}</ProCard>
        ) : (
          <Button fullWidth onClick={() => setInviting(true)}>
            Invite a team member
          </Button>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="Crew management"
      subtitle="Invite office staff and technicians, set roles, assign jobs"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={settings} current="Crew management" />}
    >
      {noticeBanner}
      <div className="hc-web__cols">
        <div className="hc-v25-web__col hc-web__col">
          <ProTable
            head={['Name', 'Role', 'Background', 'Jobs']}
            rows={team.map((m) => [
              <button key={m.id} type="button" className="hc-v25-pick hc-focus-ring" aria-expanded={selected === m.id} onClick={() => pick(m.id)}>
                {m.name}
              </button>,
              m.role,
              m.background,
              m.jobs,
            ])}
          />
          <div>
            <Button onClick={() => document.getElementById('hc-v25-invite')?.querySelector('input')?.focus()}>Invite a team member</Button>
          </div>
          {memberPanel}
        </div>
        <div className="hc-v25-web__col hc-web__col">
          <div id="hc-v25-invite">
            <ProCard title="Invite">{inviteForm}</ProCard>
          </div>
          {limitCard}
          <Banner tone="info">Removing a technician reassigns their open jobs and ends access at once.</Banner>
        </div>
      </div>
    </ProAppWebPage>
  );
}
