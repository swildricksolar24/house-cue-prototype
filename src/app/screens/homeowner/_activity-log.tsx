import { useMemo, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { logActivity, useSessionActivity, type ActivityCategory } from '../../prototype/activityLog';
import { loadJson, saveJson } from '../../prototype/store';

/**
 * Review change: the Account page's Activity Log tab (C34): every action taken in the account over the last 30 days,
 * grouped by day: by the user, their agent, the people they share it with (household; managers and tenants; the
 * landlord), their pros and HouseCue. What was done during this visit (prototype/activityLog.ts) comes first; the rest is
 * sample history, one per role (a new user has none). Anything older than 30 days is a request to the HouseCue admin
 * team, made from the card at the end.
 */

export type LogRole = 'homeowner' | 'landlord' | 'tenant';
type Who = 'you' | 'agent' | 'household' | 'manager' | 'tenant' | 'landlord' | 'pro' | 'housecue';
type Entry = { day: number; time: string; category: ActivityCategory; who: Who; name?: string; title: string; detail?: string };

const CATEGORIES: Record<ActivityCategory, { label: string; icon: IconName }> = {
  account: { label: 'Account and sign-in', icon: 'lock' },
  home: { label: 'Home details', icon: 'house' },
  jobs: { label: 'Projects', icon: 'service' },
  payments: { label: 'Payments', icon: 'credit-card' },
  agent: { label: 'Agent', icon: 'agent' },
  documents: { label: 'Documents', icon: 'document' },
};
/** The home type's name on each role's log */
const HOME_LABEL: Record<LogRole, string> = { homeowner: 'Home details', landlord: 'Properties', tenant: 'Your rental' };
const categoryLabel = (c: ActivityCategory, role: LogRole) => (c === 'home' ? HOME_LABEL[role] : CATEGORIES[c].label);
const WHO: Record<Who, string> = {
  you: 'You',
  agent: 'Your agent',
  household: 'Household',
  manager: 'Managers',
  tenant: 'Tenants',
  landlord: 'Your landlord',
  pro: 'Pros',
  housecue: 'HouseCue',
};
/** Who each role's log can be filtered by, in this order */
const WHO_BY_ROLE: Record<LogRole, Who[]> = {
  homeowner: ['you', 'agent', 'household', 'pro', 'housecue'],
  landlord: ['you', 'agent', 'manager', 'tenant', 'pro', 'housecue'],
  tenant: ['you', 'agent', 'landlord', 'pro', 'housecue'],
};
/** Tenants never pay in HouseCue, so their log has no Payments */
const TYPES_BY_ROLE: Record<LogRole, ActivityCategory[]> = {
  homeowner: ['account', 'home', 'jobs', 'payments', 'agent', 'documents'],
  landlord: ['account', 'home', 'jobs', 'payments', 'agent', 'documents'],
  tenant: ['account', 'home', 'jobs', 'agent', 'documents'],
};

/** The prototype's "today" (the sample data's dates sit around it: a pool visit booked for Nov 14, filters due Nov 18) */
const TODAY = new Date(2026, 10, 12);

/** Marty's last 30 days (days ago, newest first) */
const HOMEOWNER: Entry[] = [
  { day: 0, time: '2:40 PM', category: 'jobs', who: 'agent', title: 'Collected 3 quotes for AC repair', detail: 'Best value: Zephyrline HVAC, $374' },
  { day: 0, time: '9:14 AM', category: 'jobs', who: 'agent', title: 'Emailed 5 HVAC pros for quotes', detail: 'AC repair' },
  { day: 0, time: '8:02 AM', category: 'account', who: 'you', title: 'Signed in', detail: 'Email code · Chrome on Windows · Phoenix, AZ' },
  { day: 1, time: '4:15 PM', category: 'payments', who: 'you', title: 'Approved a $189 AC tune-up', detail: 'Zephyrline HVAC · Visa ending 4242' },
  { day: 1, time: '4:12 PM', category: 'agent', who: 'you', title: 'Asked your agent about a grinding noise from the AC', detail: 'Chat' },
  { day: 1, time: '11:30 AM', category: 'jobs', who: 'pro', name: 'Zephyrline HVAC', title: 'Sent a quote', detail: '$189 AC tune-up' },
  { day: 2, time: '6:20 PM', category: 'home', who: 'household', name: 'Jennifer Parker', title: 'Added Ceiling fans', detail: 'Living room · Appliances' },
  { day: 2, time: '10:05 AM', category: 'documents', who: 'you', title: 'Uploaded Home insurance policy 2026', detail: 'Documents · PDF, 1.2 MB' },
  { day: 4, time: '3:00 PM', category: 'jobs', who: 'agent', title: 'Booked Fernhollow Pool Care for Nov 14', detail: '$95 · within your $300 cap' },
  { day: 4, time: '2:58 PM', category: 'agent', who: 'agent', title: 'Called Fernhollow Pool Care to confirm a visit', detail: 'Call, 2 min' },
  { day: 5, time: '7:45 PM', category: 'agent', who: 'you', title: 'Changed HVAC quote count from 5 to 7', detail: 'Agent preferences' },
  { day: 5, time: '7:40 PM', category: 'account', who: 'you', title: 'Changed notification settings', detail: 'Push and email' },
  { day: 8, time: '1:10 PM', category: 'account', who: 'you', title: 'Invited Jennifer Parker to your household', detail: 'Owners and household access' },
  { day: 8, time: '9:00 AM', category: 'payments', who: 'housecue', title: 'Paid Fernhollow Pool Care $95', detail: 'Visa ending 4242 · receipt emailed' },
  { day: 11, time: '5:30 PM', category: 'home', who: 'you', title: 'Added a room: Primary bedroom', detail: 'Rooms' },
  { day: 11, time: '5:22 PM', category: 'home', who: 'you', title: 'Added Water heater', detail: 'Garage · 2019' },
  { day: 14, time: '10:40 AM', category: 'jobs', who: 'pro', name: 'Fernhollow Pool Care', title: 'Finished a visit', detail: 'Pool service · 4 photos added' },
  { day: 14, time: '8:15 AM', category: 'account', who: 'you', title: 'Signed in on a new device', detail: 'Face ID · iPhone · Phoenix, AZ' },
  { day: 18, time: '12:05 PM', category: 'agent', who: 'agent', title: 'Flagged the AC as near the end of its life', detail: 'Installed 2011 · replacement about $6,800' },
  { day: 21, time: '3:35 PM', category: 'documents', who: 'you', title: 'Uploaded Roof inspection report', detail: 'Documents · PDF, 3.4 MB' },
  { day: 21, time: '3:20 PM', category: 'jobs', who: 'you', title: 'Rated Fernhollow Pool Care 5 stars' },
  { day: 25, time: '9:50 AM', category: 'payments', who: 'you', title: 'Updated your payment method', detail: 'Visa ending 4242' },
  { day: 29, time: '6:00 PM', category: 'agent', who: 'agent', title: 'Added monsoon prep to your plan', detail: '4 reminders' },
  { day: 29, time: '8:30 AM', category: 'account', who: 'you', title: 'Exported your data', detail: 'ZIP with PDF and CSV files' },
];

/** Biff's portfolio, last 30 days: his properties, tenants and managers from the sample data */
const LANDLORD: Entry[] = [
  { day: 0, time: '3:10 PM', category: 'jobs', who: 'agent', title: 'Collected 3 quotes for a leaking faucet', detail: '1418 E Roosevelt St, Unit B · best value $140' },
  { day: 0, time: '11:45 AM', category: 'jobs', who: 'tenant', name: 'Sam Baines', title: 'Reported a leaking kitchen faucet', detail: '1418 E Roosevelt St, Unit B' },
  { day: 0, time: '8:20 AM', category: 'account', who: 'you', title: 'Signed in', detail: 'Email code · Chrome on Mac · Tucson, AZ' },
  { day: 1, time: '5:00 PM', category: 'jobs', who: 'manager', name: 'Corinne Vasquez', title: 'Approved a $140 faucet repair', detail: '1418 E Roosevelt St, Unit B · within her $250 limit' },
  { day: 1, time: '9:30 AM', category: 'payments', who: 'you', title: 'Paid the November invoice', detail: 'Portfolio plan · $27.99 · Visa ending 4242' },
  { day: 2, time: '4:40 PM', category: 'account', who: 'you', title: 'Invited Marvin Berry as a tenant', detail: '812 S 4th Ave' },
  { day: 3, time: '2:15 PM', category: 'jobs', who: 'pro', name: 'Saguaro Heating & Cooling', title: 'Finished an AC service', detail: '5602 E Pima St, Unit 2 · 6 photos added' },
  { day: 3, time: '10:00 AM', category: 'jobs', who: 'agent', title: 'Booked Saguaro Heating & Cooling', detail: '5602 E Pima St, Unit 2 · in Gerald Strickland’s access times' },
  { day: 6, time: '1:25 PM', category: 'home', who: 'tenant', name: 'Sam Baines', title: 'Gave notice to move out Nov 30', detail: '1418 E Roosevelt St, Unit B' },
  { day: 7, time: '11:00 AM', category: 'home', who: 'you', title: 'Updated the property rules', detail: '5602 E Pima St · quiet hours and pets' },
  { day: 9, time: '3:50 PM', category: 'documents', who: 'manager', name: 'Abel Torres', title: 'Uploaded a lease', detail: '5602 E Pima St, Unit 3 · PDF, 840 KB' },
  { day: 12, time: '9:15 AM', category: 'account', who: 'you', title: 'Changed Corinne Vasquez’s permissions', detail: 'Can approve projects up to $250' },
  { day: 15, time: '6:30 PM', category: 'agent', who: 'agent', title: 'Flagged a water heater near the end of its life', detail: '812 S 4th Ave · 15 years old · replacement about $1,900' },
  { day: 19, time: '10:10 AM', category: 'payments', who: 'housecue', title: 'Paid Saguaro Heating & Cooling $210', detail: 'Visa ending 4242 · receipt emailed' },
  { day: 22, time: '2:00 PM', category: 'home', who: 'you', title: 'Added a property', detail: '812 S 4th Ave · 1 unit' },
  { day: 26, time: '8:45 AM', category: 'account', who: 'you', title: 'Added a sign-in method', detail: 'Apple' },
  { day: 29, time: '4:00 PM', category: 'agent', who: 'agent', title: 'Added monsoon prep for 3 properties', detail: '9 reminders' },
];

/** The tenant's rental, last 30 days (`landlord` is the landlord's business name) */
const tenantSample = (landlord: string): Entry[] => [
  { day: 0, time: '1:30 PM', category: 'jobs', who: 'landlord', name: landlord, title: 'Approved an AC repair visit' },
  { day: 0, time: '9:10 AM', category: 'jobs', who: 'agent', title: 'Asked your landlord to approve an AC repair', detail: 'With your photos and access times' },
  { day: 0, time: '9:02 AM', category: 'jobs', who: 'you', title: 'Reported the AC blowing warm air', detail: '2 photos added' },
  { day: 1, time: '6:15 PM', category: 'home', who: 'you', title: 'Changed your access times', detail: 'Weekdays 7–9 AM' },
  { day: 1, time: '6:00 PM', category: 'account', who: 'you', title: 'Signed in', detail: 'Email code · Safari on iPhone · Phoenix, AZ' },
  { day: 4, time: '2:00 PM', category: 'jobs', who: 'pro', name: 'Desert Air Comfort', title: 'Confirmed a visit', detail: 'Nov 13, 8–9 AM' },
  { day: 7, time: '10:30 AM', category: 'agent', who: 'you', title: 'Asked your agent about the dishwasher', detail: 'Chat' },
  { day: 10, time: '4:45 PM', category: 'home', who: 'housecue', title: 'Sent you a 24-hour entry notice', detail: 'Pest control visit · text and email' },
  { day: 11, time: '8:30 AM', category: 'jobs', who: 'pro', name: 'Sonoran Pest Control', title: 'Finished a visit', detail: 'Pest control · 2 photos added' },
  { day: 16, time: '12:00 PM', category: 'documents', who: 'landlord', name: landlord, title: 'Shared your 2027 lease renewal', detail: 'PDF, 1.1 MB' },
  { day: 20, time: '7:20 PM', category: 'documents', who: 'you', title: 'Viewed your 2027 lease renewal' },
  { day: 24, time: '9:00 AM', category: 'account', who: 'you', title: 'Changed privacy settings', detail: 'Pros can contact you to arrange access' },
  { day: 28, time: '5:10 PM', category: 'account', who: 'you', title: 'Updated your phone number' },
];

const sampleFor = (role: LogRole, landlord: string) => (role === 'landlord' ? LANDLORD : role === 'tenant' ? tenantSample(landlord) : HOMEOWNER);

/** This visit's actions: Just now, then minutes ago, then the time (the sample history's times are its own) */
const sinceNow = (iso: string) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

const dayLabel = (daysAgo: number) => {
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  const d = new Date(TODAY);
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

/** The months before the 30 days, newest first: the older-records request's From and To */
const MONTHS = Array.from({ length: 24 }, (_, i) => {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - 1 - i, 1);
  return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
});
/** Why the records are needed, per role */
const REASONS: Record<LogRole, string[]> = {
  homeowner: ['Insurance claim', 'Home sale', 'Tax records', 'A dispute with a pro', 'Other'],
  landlord: ['Insurance claim', 'Property sale', 'Tax records', 'A dispute with a tenant', 'A dispute with a pro', 'Other'],
  tenant: ['A dispute with my landlord', 'Moving out', 'Insurance claim', 'Other'],
};

type OlderRequest = { from: string; to: string; reason: string; notes: string; ref: string };
const REQUEST_KEY = 'hc-activity-request';
const monthLabel = (v: string) => MONTHS.find((m) => m.value === v)?.label ?? v;

/** `landlord`: the landlord's business name, on a tenant's log */
export function ActivityLog({ role, fresh, landlord }: { role: LogRole; fresh: boolean; landlord: string }) {
  const session = useSessionActivity();
  const [type, setType] = useState('all');
  const [who, setWho] = useState('all');
  const [query, setQuery] = useState('');

  // This visit's actions (Today, at the time they happened), then the sample history; a new user has no history
  const entries = useMemo<Entry[]>(
    () => [
      ...session.map((s) => ({
        day: 0,
        time: sinceNow(s.at),
        category: s.category,
        who: 'you' as Who,
        title: s.title,
        detail: s.detail,
      })),
      ...(fresh ? [] : sampleFor(role, landlord)),
    ],
    [session, fresh, role, landlord],
  );
  const q = query.trim().toLowerCase();
  const shown = entries.filter(
    (e) =>
      (type === 'all' || e.category === type) &&
      (who === 'all' || e.who === who) &&
      (!q || [e.title, e.detail, e.name, WHO[e.who], categoryLabel(e.category, role)].join(' ').toLowerCase().includes(q)),
  );
  const days = [...new Set(shown.map((e) => e.day))];
  const filtered = type !== 'all' || who !== 'all' || Boolean(q);

  return (
    <div className="hc-c34-log">
      <div className="hc-c34-log__filters">
        <Input type="search" label="Search" hideLabel placeholder="Search activity" value={query} onValueChange={setQuery} />
        <Select
          label="Type"
          hideLabel
          options={[{ value: 'all', label: 'All types' }, ...TYPES_BY_ROLE[role].map((c) => ({ value: c, label: categoryLabel(c, role) }))]}
          value={type}
          onValueChange={setType}
        />
        <Select
          label="Who"
          hideLabel
          options={[{ value: 'all', label: 'Everyone' }, ...WHO_BY_ROLE[role].map((w) => ({ value: w, label: WHO[w] }))]}
          value={who}
          onValueChange={setWho}
        />
      </div>
      <p className="hc-small hc-muted" role="status">
        {shown.length} {shown.length === 1 ? 'action' : 'actions'} · last 30 days
      </p>

      {days.length === 0 ? (
        <Card padding="large" gap={2} className="hc-c34-log__empty">
          <p className="hc-medium-semibold">{filtered ? 'No matching activity' : 'No activity yet'}</p>
          {filtered && (
            <Button
              variant="link"
              onClick={() => {
                setType('all');
                setWho('all');
                setQuery('');
              }}
            >
              Clear filters
            </Button>
          )}
        </Card>
      ) : (
        days.map((day) => (
          <section key={day} className="hc-c34-log__day" aria-label={dayLabel(day)}>
            <h3 className="hc-small-semibold hc-muted">{dayLabel(day)}</h3>
            <ul className="hc-c34-log__list">
                {shown
                  .filter((e) => e.day === day)
                  .map((e, i) => (
                    <li key={`${e.time}-${e.title}-${i}`} className="hc-c34-log__row">
                      <span className={`hc-c34-log__icon hc-c34-log__icon--${e.category}`}>
                        <Icon name={CATEGORIES[e.category].icon} size={20} />
                      </span>
                      <div className="hc-c34-log__text">
                        <p className="hc-medium-semibold">{e.title}</p>
                        {e.detail && <p className="hc-small hc-muted">{e.detail}</p>}
                      </div>
                      <p className="hc-small hc-muted hc-c34-log__meta">
                        <span>{e.name ?? WHO[e.who]}</span>
                        <span>{e.time}</span>
                      </p>
                    </li>
                  ))}
            </ul>
          </section>
        ))
      )}

      <OlderRecords role={role} />
    </div>
  );
}

/** Older than 30 days: a request to the HouseCue admin team (kept for the visit; prototype only, nothing is sent) */
function OlderRecords({ role }: { role: LogRole }) {
  const [request, setRequest] = useState<OlderRequest | null>(() => loadJson<OlderRequest | null>('session', REQUEST_KEY, null));
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(MONTHS[2].value);
  const [to, setTo] = useState(MONTHS[0].value);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const send = () => {
    if (from > to) return setError('From must be the same month as To or earlier.');
    if (!reason) return setError('Choose a reason.');
    const next = { from, to, reason, notes: notes.trim(), ref: `REQ-${Math.floor(40000 + Math.random() * 9999)}` };
    saveJson('session', REQUEST_KEY, next);
    setRequest(next);
    setOpen(false);
    logActivity({ category: 'account', title: 'Requested activity older than 30 days', detail: `${monthLabel(from)} to ${monthLabel(to)} · ${next.ref}` });
  };

  return (
    <Card padding="large" gap={3} className="hc-c34-log__older">
      <h3 className="hc-large-bold">Older Activity</h3>
      {request ? (
        <>
          <p className="hc-medium">
            Request {request.ref} sent to the HouseCue admin team: {monthLabel(request.from)} to {monthLabel(request.to)} ({request.reason}).
            You’ll get the records by email within 2 business days.
          </p>
          <Button
            variant="secondary"
            className="hc-c34-log__start"
            onClick={() => {
              saveJson('session', REQUEST_KEY, null);
              setRequest(null);
              logActivity({ category: 'account', title: 'Cancelled a request for older activity', detail: request.ref });
            }}
          >
            Cancel request
          </Button>
        </>
      ) : open ? (
        <>
          <div className="hc-c34-log__form">
            <Select label="From" required options={MONTHS} value={from} onValueChange={(v) => (setFrom(v), setError(null))} />
            <Select label="To" required options={MONTHS} value={to} onValueChange={(v) => (setTo(v), setError(null))} />
            <Select
              className="hc-c34-log__wide"
              label="Reason" required
              placeholder="Choose…"
              options={REASONS[role].map((v) => ({ value: v, label: v }))}
              value={reason}
              onValueChange={(v) => (setReason(v), setError(null))}
            />
            <Input className="hc-c34-log__wide" type="multiline" rows={3} label="Notes" value={notes} onValueChange={setNotes} />
          </div>
          {error && (
            <p className="hc-small hc-c34-log__error" role="alert">
              {error}
            </p>
          )}
          <div className="hc-c34-log__actions">
            <Button variant="secondary" onClick={() => (setOpen(false), setError(null))}>
              Cancel
            </Button>
            <Button onClick={send}>Send request</Button>
          </div>
        </>
      ) : (
        <>
          <p className="hc-medium">Records older than 30 days come from the HouseCue admin team.</p>
          <Button variant="secondary" className="hc-c34-log__start" onClick={() => setOpen(true)}>
            Request older records
          </Button>
        </>
      )}
    </Card>
  );
}
