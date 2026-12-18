import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import type { IconName } from '../../../components/Icon/Icon';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { TaskRow, type TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { getActiveUser } from '../../prototype/journeys';
import { getCompanyName } from '../../prototype/portfolio';
import { firstName, rentalLabel, useTenantInvite, type TenantInvite } from '../../prototype/tenantInvite';
import { useTenantBack } from './_tenant-back';
import { tenantJobs } from './_tenant-jobs';
import { useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import './C33-notification-center.css';

type Filter = 'all' | 'action';
type Tone = TaskRowTagTone | 'neutral';
type Notice = {
  id: string;
  group: 'Today' | 'Earlier';
  title: string;
  meta: string;
  /** Web meta when it differs from mobile */
  webMeta?: string;
  icon: IconName;
  tag: string;
  tone: Tone;
  needsAction?: boolean;
  /** Only in the web frame */
  webOnly?: boolean;
  to: string;
};

const notices: Notice[] = [
  { id: 'quotes', group: 'Today', title: '3 quotes are in for AC repair', meta: 'Compare by 6 PM · 10 min ago', icon: 'notification', tag: 'New', tone: 'info', to: 'C14' },
  {
    id: 'booking',
    group: 'Today',
    title: 'Approve a $189 booking',
    meta: 'Zephyrline HVAC · Thu 8–10 AM',
    webMeta: 'Zephyrline HVAC · Thu 8–10 AM · 1 h ago',
    icon: 'calendar',
    tag: 'Action',
    tone: 'warning',
    needsAction: true,
    to: 'C16',
  },
  { id: 'agent', group: 'Today', title: 'Your agent emailed 5 HVAC pros', meta: 'Agent · 9:14 AM', icon: 'chat', tag: 'Agent', tone: 'info', webOnly: true, to: 'C10' },
  { id: 'filter', group: 'Earlier', title: 'Filter change due Nov 28', meta: 'Tasks · Yesterday', icon: 'tasks', tag: 'Task', tone: 'neutral', to: 'C11' },
  { id: 'warranty', group: 'Earlier', title: 'Warranty ends in 30 days', meta: 'Water Heater · Nov 3', icon: 'shield', tag: 'Warranty', tone: 'success', to: 'C25' },
  { id: 'export', group: 'Earlier', title: 'Your data export is ready', meta: 'Settings · Nov 1', icon: 'document', tag: 'Account', tone: 'neutral', webOnly: true, to: 'C34' },
];

/**
 * Review change: the tenant's notifications (tenant journey): entry notices for visits, updates on their requests and the
 * welcome, from the landlord's jobs on their unit (status only). Built from tenantJobs (_tenant-jobs.ts).
 */
function tenantNotices(persona: TenantInvite): Notice[] {
  const company = getCompanyName();
  const jobs = tenantJobs(persona);
  const list: Notice[] = jobs
    .filter((j) => j.kind !== 'closed')
    .map((j) =>
      j.status === 'Pro needs access'
        ? { id: j.id, group: 'Today', title: `A pro couldn’t get in: ${j.title}`, meta: `${j.next} · pick a time that works`, icon: 'calendar', tag: 'Action', tone: 'warning', needsAction: true, to: 'C85' }
        : j.kind === 'visit'
          ? { id: j.id, group: 'Today', title: `Entry notice: ${j.title}`, meta: `${j.next} · from ${company}`, icon: 'calendar', tag: 'Visit', tone: 'info', to: 'C85' }
          : { id: j.id, group: 'Today', title: `${j.title}: ${j.status.toLowerCase()}`, meta: j.next, icon: 'tasks', tag: j.status === 'Waiting on you' ? 'Action' : 'Update', tone: j.status === 'Waiting on you' ? 'warning' : 'info', needsAction: j.status === 'Waiting on you', to: 'C18' },
    );
  for (const j of jobs.filter((x) => x.kind === 'closed')) list.push({ id: j.id, group: 'Earlier', title: `${j.title}: ${j.status.toLowerCase()}`, meta: j.next, icon: 'check', tag: 'Done', tone: 'success', to: 'C18' });
  list.push({ id: 'welcome', group: 'Earlier', title: `Welcome to HouseCue, ${firstName(persona.name)}`, meta: `${company} invited you to ${rentalLabel(persona)}`, icon: 'home', tag: 'Account', tone: 'neutral', to: 'C34' });
  return list;
}

/** C33 Notification center — Figma mobile 218:22046, web 218:22964 (J1 Settings & account step 2). States: Empty / Loading / Error (B2 110:6515…110:7068). */
export default function NotificationCenter(_: ScreenProps) {
  const { device, screenState: rawState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const screenState = useNewUserState(rawState);
  const flow = useFlow();
  const [filter, setFilter] = useState<Filter>('all');
  const [read, setRead] = useState(false);
  const [push, setPush] = useState(true);
  const [email, setEmail] = useState(true);
  const [sms, setSms] = useState(false);
  const web = device === 'web';
  const tenantUser = getActiveUser() === 'tenant';
  // Review change: a landlord opens this from Settings (Export my data); they keep their own nav (Account) and Back returns
  // to Settings. They used to get the homeowner app's nav (Dashboard, Agent, Jobs, Plan), all the demo homeowner's.
  const landlordUser = getActiveUser() === 'landlord';
  const role = tenantUser ? 'tenant' : landlordUser ? 'landlord' : 'homeowner';
  const tenantBack = useTenantBack();
  const { persona } = useTenantInvite();
  const all = tenantUser ? tenantNotices(persona) : notices;

  const chips = (
    <ChipGroup className="hc-c33-chips" role="radiogroup" aria-label="Filter notifications">
      {(
        [
          ['all', 'All'],
          ['action', 'Needs action'],
        ] as const
      ).map(([key, label]) => (
        <Chip
          key={key}
          role="radio"
          aria-checked={filter === key}
          className="hc-c33-chip" selected={filter === key}
          onClick={() => setFilter(key)}
        >
          {label}
        </Chip>
      ))}
    </ChipGroup>
  );

  const visible = all.filter((n) => (web || !n.webOnly) && (filter === 'all' || n.needsAction));

  const group = (name: Notice['group']) => {
    const items = visible.filter((n) => n.group === name);
    if (!items.length) return null;
    return (
      <>
        <h2 className="hc-large-bold">{name}</h2>
        <div>
          {items.map((n) => {
            const tag = read && n.tag === 'New' ? undefined : n.tag;
            return (
              <TaskRow
                key={n.id}
                className={n.tone === 'neutral' ? 'hc-c33-row--neutral' : undefined}
                title={n.title}
                meta={web && n.webMeta ? n.webMeta : n.meta}
                icon={n.icon}
                tag={tag}
                // TaskRow has no neutral tone; the neutral pill is styled locally (see CSS)
                tagTone={n.tone === 'neutral' ? 'info' : n.tone}
                onClick={() => flow.go(n.to)}
              />
            );
          })}
        </div>
      </>
    );
  };

  let list;
  if (screenState === 'loading') {
    list = (
      <>
        <h2 className="hc-large-bold">Today</h2>
        <div className="hc-c33-skeletons">
          <SkeletonCard label="Loading notifications" />
          <SkeletonCard label="Loading notifications" />
          <SkeletonCard label="Loading notifications" />
        </div>
      </>
    );
  } else if (screenState === 'error') {
    list = (
      <>
        <h2 className="hc-large-bold">Today</h2>
        <StateBlock
          kind="error"
          title="Couldn’t load notifications"
          body="Check your connection and try again. Nothing was lost."
          actionLabel="Try again"
        />
      </>
    );
  } else if (screenState === 'empty') {
    list = (
      <>
        <h2 className="hc-large-bold">Today</h2>
        <StateBlock title="You’re all caught up" body="Updates about your home and projects show up here." />
      </>
    );
  } else {
    list = (
      <>
        {group('Today')}
        {group('Earlier')}
      </>
    );
  }

  const listReady = screenState === 'default';

  if (!web) {
    return (
      // Review change: a tenant's Back returns to where they opened Notifications (their Home), not a homeowner journey step
      <MobileShell
        header={{ title: 'Notifications', onBack: tenantUser ? tenantBack : landlordUser ? () => flow.go('C34') : undefined }}
        tab={landlordUser ? 'account' : 'home'}
        role={role}
      >
        {chips}
        {list}
        {listReady && (
          <button type="button" className="hc-c33-link hc-focus-ring" onClick={() => setRead(true)}>
            Mark all as read
          </button>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={landlordUser ? 'account' : 'home'} role={role}>
      <div className="hc-web">
        <header className="hc-c33-web__head">
          <h1 className="hc-h2">Notifications</h1>
          {chips}
          <Button variant="secondary" onClick={() => setRead(true)}>
            Mark all as read
          </Button>
        </header>
        <div className="hc-web__cols">
          <Card className="hc-c33-card hc-c33-web__main" padding="large" gap={1}>{list}</Card>
          <Card className="hc-c33-card hc-c33-web__side" as="aside" padding="large" gap={1}>
            <h2 className="hc-large-bold">How we reach you</h2>
            <SettingRow title="Push notifications" description={tenantUser ? 'Entry notices and repair updates' : 'Quotes, approvals and project updates'} checked={push} onCheckedChange={setPush} />
            <SettingRow
              title="Email"
              description="Receipts, summaries and anything you miss in the app"
              checked={email}
              onCheckedChange={setEmail}
            />
            <SettingRow
              title="Text messages"
              description="Only urgent: emergencies and same-day changes"
              checked={sms}
              onCheckedChange={setSms}
            />
            <button type="button" className="hc-c33-link hc-focus-ring" onClick={() => flow.go('C34')}>
              More in Settings
            </button>
          </Card>
        </div>
      </div>
    </WebShell>
  );
}
