import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { logAuditEntry } from './_audit-data';
import { DEFAULT_VIEW_AS, STATUS_PILL, usePeople, type PersonNow } from './_people-data';
import './AD27-view-as-user.css';

type Session = { caseRef: string; reason: string; started: string; minutes: number; ended?: string };
type LogEntry = { time: string; text: string };

const REASONS = ['Check agent booking', 'Check a charge or payout', 'Investigate a dispute', 'Fraud review', 'Account recovery', 'Check setup or documents'];

/** Figma's session: Ticket #48199, check agent booking, started 10:02 AM by Senior, 26 minutes left */
const FIGMA_SESSION: Session = { caseRef: 'Ticket #48199', reason: 'Check agent booking', started: '10:02 AM by Senior', minutes: 26 };

/** The reason a session is usually opened for, from the case it came from */
const reasonFor = (hint: string) =>
  /^(Fraud|Review)/.test(hint)
    ? 'Fraud review'
    : hint.includes('48190')
      ? 'Account recovery'
      : hint.includes('48199')
        ? 'Check agent booking'
        : hint.startsWith('Ticket')
          ? 'Check a charge or payout'
          : 'Check setup or documents';

/** The prototype's clock for the audit log: a minute per entry from `from` minutes past 10 AM */
const clock = (n: number, from: number) => `10:${String(from + n).padStart(2, '0')} AM`;

/**
 * AD27 View as user — Figma web 215:2302 (J4 Admin, nav People). A read-only, audited view of the app as one user sees
 * it: ?user=<id> picks the person (from User management, the fraud queue …); with none, Goldie Wilson, the homeowner on
 * ticket #48199 that Figma's frame views as. The breadcrumb comes from ?from= (users, fraud, disputes …).
 * Review change (redesign for the ~726px content column): Figma draws the Session card in a 360px column beside a 560px
 * placeholder for the user's app. Here the Session card and an Audit log card sit side by side under the banner, and the
 * user's app runs the full width under them.
 * Review change: Figma's placeholder ("Homeowner app as this user sees it (read-only render)") becomes a framed summary
 * of that person's app drawn with the console's components: Home (three tiles and what's next, with their main button
 * shown disabled), Jobs (or Requests for a tenant) and Agent. It is not the real app; nothing in it can be pressed.
 * Review change: Figma's Session card says Account "Homeowner"; it names the person too ("Goldie Wilson · Homeowner").
 * Review change: only Figma's session (Goldie Wilson, #48199) is already running. Anyone else starts with Start a
 * session: a reason (required) and the ticket or case (blank to start; Admin Demo fills both from the person's open
 * case), as every session is logged with its reason. End session ends it and says so; Start a new session asks again.
 * Review change: the Audit log card lists what this session logged (started, each tab viewed, ended): Figma's subtitle
 * says every session is logged. It links to the System audit log (AD16).
 * Review change: staff accounts can't be viewed as (not drawn): the page says so and goes back to User management.
 * Review change: an account that can't sign in (locked, deactivated by them or on User management, removed) shows that
 * they see the sign-in page instead of the app.
 * Review change: starting a session writes an entry to the System audit log (AD16), shown under View as user and in that person's filtered view.
 */
export default function ViewAsUser(_: ScreenProps) {
  const [params] = useSearchParams();
  const people = usePeople();
  const person = people.find((p) => p.id === params.get('user')) ?? people.find((p) => p.id === DEFAULT_VIEW_AS)!;
  return <ViewAs key={person.id} person={person} />;
}

function ViewAs({ person }: { person: PersonNow }) {
  const navigate = useNavigate();
  const figma = person.id === DEFAULT_VIEW_AS;
  const [session, setSession] = useState<Session | null>(figma ? FIGMA_SESSION : null);
  const [log, setLog] = useState<LogEntry[]>(
    figma
      ? [
          { time: '10:02 AM', text: 'Session started by Senior · check agent booking · Ticket #48199' },
          { time: '10:02 AM', text: 'Viewed Home' },
        ]
      : [],
  );
  const [reason, setReason] = useState('');
  const [caseRef, setCaseRef] = useState('');
  const [tab, setTab] = useState<'home' | 'list' | 'agent'>('home');
  const crumb = useAdminCrumb('View as user');

  const add = (text: string) => {
    const time = clock(log.length, figma ? 1 : 30);
    setLog((l) => [...l, { time, text }]);
    return time;
  };

  const running = session && !session.ended;
  useDemoActions(
    !running && person.type !== 'Staff'
      ? [
          {
            label: 'Admin Demo',
            onClick: () => {
              setReason(person.caseHint ? reasonFor(person.caseHint) : 'Check setup or documents');
              setCaseRef(person.caseHint ?? '');
            },
          },
        ]
      : [],
  );

  const page = (children: ReactNode) => (
    <AdminPage active="people" breadcrumb={crumb} title="View as user" subtitle="Read-only · every session is logged">
      {children}
    </AdminPage>
  );

  if (person.type === 'Staff')
    return page(
      <StateBlock
        title="Staff accounts can’t be viewed as"
        body={`${person.name} is HouseCue staff. View as user is for homeowners, landlords, tenants and pros.`}
        actionLabel="Back to User management"
        onAction={() => navigate(adminPath('AD02'))}
      />,
    );

  const start = () => {
    const time = clock(log.length, figma ? 1 : 30);
    setSession({ caseRef: caseRef.trim(), reason, started: `${time} by you`, minutes: 30 });
    setLog((l) => [...l, { time, text: `Session started by you · ${reason.toLowerCase()}${caseRef.trim() ? ` · ${caseRef.trim()}` : ''}` }, { time, text: 'Viewed Home' }]);
    setTab('home');
    // Every session is logged: it shows in the System audit log (AD16) under View as user
    logAuditEntry({
      action: 'View as user (30 min)',
      object: person.type,
      reason: caseRef.trim() || reason,
      kinds: ['view-as'],
      personId: person.id,
      details: [
        ['Account', `${person.name} · ${person.type} · ${person.metro}`],
        ['Session reason', reason],
        ['Viewed', 'Home · read-only'],
      ],
      links: [{ label: 'Open View as user', to: adminPath('AD27', `?user=${person.id}&from=system-audit`) }],
    });
  };
  const end = () => {
    const time = add('Session ended');
    setSession((s) => (s ? { ...s, ended: time } : s));
  };
  const view = person.view!;
  const tabs: { key: typeof tab; label: string }[] = [
    { key: 'home', label: 'Home' },
    { key: 'list', label: view.listLabel },
    ...(view.agent ? [{ key: 'agent' as const, label: 'Agent' }] : []),
  ];
  const pill = STATUS_PILL[person.status];
  // An account turned off on User management sees the sign-in page
  const blocked =
    person.status === 'deactivated'
      ? 'Deactivated by an admin: they see the sign-in page until the account is reinstated.'
      : person.status === 'removed'
        ? 'Removed from the network: they see the sign-in page and can’t sign in.'
        : view.blocked;

  const sessionCard = session && (
    <Card gap={3} className="hc-ad27-card">
      <h2 className="hc-large-bold">Session</h2>
      <dl className="hc-support-kv">
        <div>
          <dt>Account</dt>
          <dd>
            {person.name} · {person.type}
          </dd>
        </div>
        <div>
          <dt>Case</dt>
          <dd>{session.caseRef || '—'}</dd>
        </div>
        <div>
          <dt>Reason</dt>
          <dd>{session.reason}</dd>
        </div>
        <div>
          <dt>Started</dt>
          <dd>{session.started}</dd>
        </div>
        {session.ended && (
          <div>
            <dt>Ended</dt>
            <dd>{session.ended}</dd>
          </div>
        )}
      </dl>
      {session.ended ? (
        <Button
          className="hc-support__start"
          variant="secondary"
          onClick={() => {
            setSession(null);
            setReason('');
            setCaseRef('');
          }}
        >
          Start a new session
        </Button>
      ) : (
        <Button className="hc-support__start" onClick={end}>
          End session
        </Button>
      )}
    </Card>
  );

  const logCard = (
    <Card gap={3} className="hc-ad27-card">
      <h2 className="hc-large-bold">Audit log</h2>
      {log.length ? (
        <ol className="hc-ad27-log">
          {log.map((e, i) => (
            <li key={i}>
              <span className="hc-small hc-muted hc-ad27-log__time">{e.time}</span>
              <span className="hc-medium">{e.text}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="hc-medium hc-muted">Nothing logged yet. Starting a session logs who, why and when.</p>
      )}
      <Button className="hc-support__start" size="small" variant="secondary" to={adminPath('AD16', `?from=view-as&user=${person.id}`)}>
        Open system audit log
      </Button>
    </Card>
  );

  const startCard = (
    <Card gap={3} className="hc-ad27-card">
      <h2 className="hc-large-bold">Start a session</h2>
      <p className="hc-medium hc-muted">
        You’ll see {person.name}’s app as they see it, read-only, for 30 minutes. The reason and case are saved to the audit log.
      </p>
      <Select
        label="Reason" required
        placeholder="Choose a reason"
        options={REASONS.map((r) => ({ value: r, label: r }))}
        value={reason}
        onValueChange={setReason}
      />
      <Input label="Ticket or case" helper="Optional, e.g. Ticket #48213" value={caseRef} onValueChange={setCaseRef} />
      <Button className="hc-support__start" onClick={reason ? start : undefined}>
        Start session
      </Button>
    </Card>
  );

  const home = (
    <div className="hc-ad27-app__body">
      <div className="hc-support__grid3">
        {view.tiles.map((t) => (
          <StatTile key={t.label} label={t.label} value={t.value} meta={t.meta || undefined} />
        ))}
      </div>
      {view.next && (
        <div className="hc-ad27-next">
          <div className="hc-admin-cell">
            <span className="hc-medium-semibold">{view.next.title}</span>
            <span className="hc-small hc-muted">{view.next.meta}</span>
          </div>
          <StatusPill label={view.next.status} tone={view.next.tone} />
          {view.next.action && (
            <Button size="small" disabled title="Read-only: no actions while viewing as this user">
              {view.next.action}
            </Button>
          )}
        </div>
      )}
    </div>
  );

  const list = view.jobs.length ? (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-ad27-table">
        <thead>
          <tr>
            <th scope="col">{view.listLabel === 'Requests' ? 'Request' : 'Job'}</th>
            <th scope="col">Status</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {view.jobs.map((j) => (
            <tr key={j.title}>
              <th scope="row">
                <span className="hc-admin-cell">
                  <span>{j.title}</span>
                  <span className="hc-small hc-muted">{j.meta}</span>
                </span>
              </th>
              <td className="hc-admin-nowrap">
                <StatusPill label={j.status} tone={j.tone} />
              </td>
              <td>{j.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <StateBlock title={`No ${view.listLabel.toLowerCase()} yet`} body={`${person.name}’s ${view.listLabel.toLowerCase()} show up here.`} />
  );

  const agent = (
    <ol className="hc-ad27-log">
      {(view.agent ?? []).map((a) => (
        <li key={a.what}>
          <span className="hc-small hc-muted hc-ad27-log__time">{a.when}</span>
          <span className="hc-medium">{a.what}</span>
        </li>
      ))}
    </ol>
  );

  const app = (
    <section className="hc-ad27-app" aria-label={`${view.app} as ${person.name} sees it (read-only)`}>
      <div className="hc-ad27-app__bar">
        <div className="hc-admin-cell">
          <span className="hc-medium-semibold">
            {view.app} · as {person.name} sees it
          </span>
          <span className="hc-small hc-muted">Read-only render · nothing here can be pressed</span>
        </div>
        <StatusPill label="Read-only" tone="neutral" />
      </div>
      {blocked ? (
        <div className="hc-ad27-app__body">
          <StateBlock title="They can’t open the app" body={blocked} />
        </div>
      ) : (
        <>
          <div className="hc-support-tabs hc-ad27-tabs" role="tablist" aria-label={`${person.name}’s app`}>
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                className="hc-support-tabs__tab"
                onClick={() => {
                  if (t.key !== tab) add(`Viewed ${t.label}`);
                  setTab(t.key);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="hc-ad27-app__panel">
            {tab === 'home' ? home : tab === 'list' ? <div className="hc-ad27-app__body">{list}</div> : <div className="hc-ad27-app__body">{agent}</div>}
          </div>
        </>
      )}
    </section>
  );

  return page(
    <>
      {running ? (
        <Banner tone="warning" title={`Viewing as ${person.type} · read-only`}>
          {[session.caseRef, `reason: ${session.reason.toLowerCase()}`, `ends in ${session.minutes} min`].filter(Boolean).join(' · ')}. No actions, payments or
          messages are possible.
        </Banner>
      ) : session?.ended ? (
        <Banner tone="success" title="Session ended">
          Logged to the audit log at {session.ended}. You no longer see {person.name}’s app.
        </Banner>
      ) : (
        <Banner tone="info" title={`View ${person.name}’s app`}>
          {person.type} · {person.metro} · {pill.label}. Start a session to see what they see. Sessions are read-only and logged.
        </Banner>
      )}
      <div className="hc-support__grid2 hc-ad27-top">
        {session ? sessionCard : startCard}
        {logCard}
      </div>
      {running && app}
    </>,
  );
}
