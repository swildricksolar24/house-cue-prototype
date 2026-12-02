import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import type { IconName } from '../../../components/Icon/Icon';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { TaskRow, type TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { getActiveUser } from '../../prototype/journeys';
import { TenantJobsList } from './_tenant-jobs-list';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { NewRequestDialog } from './_new-request-dialog';
import './C40-my-jobs.css';

type Filter = 'upcoming' | 'active' | 'past';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'active', label: 'Active' },
  { key: 'past', label: 'Past' },
];

type JobTone = TaskRowTagTone | 'neutral';
type Job = {
  id: string;
  title: string;
  meta: string;
  /** Web copy where it differs from mobile */
  webMeta?: string;
  icon: IconName;
  tag: string;
  tone: JobTone;
  /** Screen the row opens */
  to?: string;
};

/** Jobs and requests from the Figma frames (mobile 211:11348, web 211:11349). Invented sample pros. */
const JOBS: Record<string, Job> = {
  ac: {
    id: 'ac',
    title: 'AC repair',
    meta: 'Zephyrline HVAC · Thu, Nov 13, 8–10 AM',
    webMeta: 'Zephyrline HVAC · Thu, Nov 13, 8–10 AM · $189 held',
    icon: 'service',
    tag: 'Booked',
    tone: 'success',
    to: 'C18',
  },
  garage: {
    id: 'garage',
    title: 'Garage door spring',
    meta: 'Larkspur Door Co. · today · in progress',
    icon: 'service',
    tag: 'In progress',
    tone: 'warning',
    to: 'C18',
  },
  quotes: {
    id: 'quotes',
    title: 'Getting quotes: water heater',
    meta: '3 of 5 in · window closes 6 PM',
    icon: 'search',
    tag: 'Quotes',
    tone: 'warning',
    to: 'C48',
  },
  estimate: {
    id: 'estimate',
    title: 'Estimate visit: pool pump',
    meta: 'Fernhollow Pool Care · Mon, Nov 17, 1 PM',
    webMeta: 'Mon, Nov 17, 1 PM · confirm by tonight',
    icon: 'calendar',
    tag: 'Estimate',
    tone: 'neutral',
    to: 'C49',
  },
  // Review change: a job that's finished but still waits for your sign-off (Done), so Done and Complete both have one
  faucet: {
    id: 'faucet',
    title: 'Kitchen faucet replacement',
    meta: 'Copperwick Pipe Co. · finished today · sign off to release $210',
    icon: 'check',
    tag: 'Done',
    tone: 'info',
    to: 'C20',
  },
  pool: {
    id: 'pool',
    title: 'Pool pump repair',
    meta: 'Feb 10, 2026 · $320 · you reviewed it',
    webMeta: 'Fernhollow Pool Care · Feb 10, 2026 · $320 · you reviewed it',
    icon: 'check',
    tag: 'Complete',
    tone: 'success',
  },
  dryer: {
    id: 'dryer',
    title: 'Dryer vent cleaning',
    meta: 'Cancelled by the pro · hold released in full',
    icon: 'close',
    tag: 'Cancelled',
    tone: 'neutral',
  },
};

/**
 * Review change: the homeowner's jobs are grouped by status, in this order: Quotes, In progress, Estimate, Booked, Done
 * (finished, waiting for your sign-off), Complete (closed: reviewed and paid, or cancelled). This replaces the Upcoming /
 * Active / Past chips and the separate "Requests in progress" card on web.
 */
const GROUPS: { name: string; ids: string[] }[] = [
  { name: 'Quotes', ids: ['quotes'] },
  { name: 'In progress', ids: ['garage'] },
  { name: 'Estimate', ids: ['estimate'] },
  { name: 'Booked', ids: ['ac'] },
  { name: 'Done', ids: ['faucet'] },
  { name: 'Complete', ids: ['pool', 'dryer'] },
];


/** C40 My jobs — Figma mobile 211:11348, web 211:11349 (J1 Review & book step 5, Job in progress step 1).
 *  States: ?state=empty|loading|error (109:4106…109:4617), ?state=tenant (tenant view, status only, 272:35989 / 321:75712). */
export default function MyJobs(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  // Review change: a tenant opening Jobs from their nav gets the tenant view (status only) too, not just ?state=tenant
  const [tenant] = useState(params.get('state') === 'tenant' || getActiveUser() === 'tenant');
  const [filter, setFilter] = useState<Filter>('upcoming');
  const [requesting, setRequesting] = useState(false);

  const open = (code?: string) => {
    if (!code) return undefined;
    // Stay inside the journey when the next step is the screen the row opens (Job in progress → C18)
    return () => (flow.journey.steps[flow.index + 1]?.code === code ? flow.goNext() : flow.go(code));
  };

  const row = (id: string, web = false) => {
    const j = JOBS[id];
    return (
      <TaskRow
        key={id}
        title={j.title}
        meta={web ? j.webMeta ?? j.meta : j.meta}
        icon={j.icon}
        tag={j.tag}
        tagTone={j.tone === 'neutral' ? 'info' : j.tone}
        className={j.tone === 'neutral' ? 'hc-c40-row--neutral' : undefined}
        onClick={open(j.to)}
      />
    );
  };

  const chips = (
    <div className="hc-c40-chips" role="radiogroup" aria-label="Show jobs">
      {FILTERS.map((f) => (
        <button
          key={f.key}
          type="button"
          role="radio"
          aria-checked={filter === f.key}
          className={['hc-c40-chip', filter === f.key && 'hc-c40-chip--selected'].filter(Boolean).join(' ')}
          onClick={() => setFilter(f.key)}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  const empty = (
    <StateBlock
      title="No jobs yet"
      body="Jobs you request or book show up here."
      actionLabel="Request a service"
      onAction={() => flow.go('C13')}
    />
  );
  const error = (
    <StateBlock
      kind="error"
      title="Couldn’t load your jobs"
      body="Check your connection and try again. Nothing was lost."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );
  const loading = (
    <>
      <SkeletonCard label="Loading jobs" />
      <SkeletonCard label="Loading jobs" />
      <SkeletonCard label="Loading jobs" />
    </>
  );
  const stateContent = screenState === 'empty' ? empty : screenState === 'error' ? error : screenState === 'loading' ? loading : null;

  /* ---------------- Tenant view (status only) ---------------- */
  // Review change: the list is shared with Home's Requests and visits card (_tenant-jobs-list.tsx), so they always match
  if (tenant) {
    if (device === 'mobile') {
      return (
        <MobileShell role="tenant" tab="jobs" header={{ title: 'Jobs', showBack: false }}>
          {/* Review change: current jobs (Upcoming, Active), then Past jobs on their own */}
          <TenantJobsList device="mobile" from="jobs" groups={['upcoming', 'active']} />
          <h2 className="hc-large-bold">Past jobs</h2>
          <TenantJobsList device="mobile" from="jobs" groups={['past']} filters={false} showNote={false} />
        </MobileShell>
      );
    }
    return (
      <WebShell role="tenant" nav="jobs">
        <div className="hc-c40-web">
          {/* Review change: New request sits above the card, at the right of the page title */}
          <header className="hc-c40-web__head">
            <h1 className="hc-h2">Jobs</h1>
            <Button onClick={() => flow.go('C13', '?from=jobs')}>New request</Button>
          </header>
          {/* Review change: the filters, table and note sit in one card, like Home's Requests and visits: current jobs
              (Upcoming, Active); Past jobs have a card of their own below */}
          <section className="hc-c40-jobs-card" aria-label="Current jobs">
            <TenantJobsList device="web" from="jobs" newRequest={false} groups={['upcoming', 'active']} />
          </section>
          {/* Review change: done and not-covered jobs in their own card below the current ones */}
          <section className="hc-c40-jobs-card" aria-labelledby="hc-c40-past-title">
            <h2 id="hc-c40-past-title" className="hc-large-bold">
              Past jobs
            </h2>
            <TenantJobsList device="web" from="jobs" newRequest={false} groups={['past']} filters={false} showNote={false} />
          </section>
        </div>
      </WebShell>
    );
  }

  /* ---------------- Homeowner ---------------- */
  // Review change: each status is its own card
  const groups = (web: boolean) =>
    GROUPS.map((g) => (
      <section key={g.name} className="hc-c40-card hc-c40-group" aria-labelledby={`hc-c40-group-${g.name}`}>
        <h2 id={`hc-c40-group-${g.name}`} className="hc-c40-group__title">
          {g.name}
          <span className="hc-c40-group__count">{g.ids.length}</span>
        </h2>
        <div>{g.ids.map((id) => row(id, web))}</div>
      </section>
    ));

  if (device === 'mobile') {
    return (
      <MobileShell tab="jobs" header={{ title: 'My jobs', showBack: false }} background={stateContent ? 'card' : 'page'}>
        {stateContent ?? groups(false)}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-c40-web">
        <header className="hc-c40-web__head">
          <h1 className="hc-h2">My jobs</h1>
          {/* Review change: "New Job" (was New request) opens the New request dialog over My jobs instead of going to C13 */}
          <Button onClick={() => setRequesting(true)}>New Job</Button>
        </header>
        {requesting && <NewRequestDialog onContinue={() => flow.go('C48')} onCancel={() => setRequesting(false)} />}
        {stateContent ? (
          <section className="hc-c40-card">
            <div className="hc-c40-stack">{stateContent}</div>
          </section>
        ) : (
          <div className="hc-c40-groups">{groups(true)}</div>
        )}
      </div>
    </WebShell>
  );
}
