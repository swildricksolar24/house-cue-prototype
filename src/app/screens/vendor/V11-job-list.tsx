import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import {
  inProSetup,
  ProAppMobilePage,
  ProAppWebPage,
  ProCard,
  ProChip,
  ProNotLivePage,
  ProTable,
  useProFrom,
} from './_pro-signup';
import './V11-job-list.css';
import { ProPeoplePage } from './_pro-people';
import { ProTemplatesPage } from './_pro-templates';
import { useDemoActions } from '../../prototype/DemoTools';
import { PRO_NAME } from '../../standing/store';
import { setProjectState } from '../homeowner/_project-data';
import { nextVisit, visitCount } from '../homeowner/_visits';
import { withLog } from '../homeowner/_project-state';
import { useLiveRequests } from './_pro-live';

type Tab = 'upcoming' | 'active' | 'completed';

type Job = {
  when: string;
  job: string;
  area: string;
  status: string;
  tone: StatusTone;
  payment: string;
  /** Phone row meta (Figma words each row its own way) */
  meta: string;
  /** Where the row opens (review change): job detail V12, on-site V13, visit scheduling V32, rate the homeowner V57; none for jobs V12 doesn't draw */
  code?: string;
  query?: string;
};

/**
 * Upcoming as drawn. Active and Completed have no rows in Figma: Active is today's 9:00 AM job from V08, Completed the
 * signed-off jobs on V16 Earnings (the latest two of the 42).
 */
const JOBS: Record<Tab, Job[]> = {
  upcoming: [
    { when: 'Thu, Nov 20 · 9–11 AM', job: 'Water heater repair', area: 'Phoenix', status: 'Confirmed', tone: 'success', payment: 'Held', meta: 'Thu, Nov 20 · 9–11 AM · payment held', code: 'V12', query: 'job=water-heater' },
    { when: 'Fri, Nov 21 · 1–3 PM', job: 'Faucet replacement', area: 'Mesa', status: 'Needs confirmation', tone: 'warning', payment: 'Held', meta: 'Fri, Nov 21 · 1–3 PM · needs confirmation' },
    { when: 'Mon, Nov 24 · 10 AM', job: 'Estimate visit: repipe', area: 'Oro Valley', status: 'Visit', tone: 'info', payment: 'No charge', meta: 'Mon, Nov 24 · 10 AM · Oro Valley', code: 'V32' },
  ],
  active: [
    { when: 'Today · 9:00 AM', job: 'Water heater repair', area: 'Phoenix', status: 'In progress', tone: 'info', payment: 'Held', meta: 'Today · 9:00 AM · 3142 E Example St', code: 'V13', query: 'job=water-heater' },
  ],
  completed: [
    { when: 'Mon, Nov 17', job: 'Faucet replacement', area: 'Mesa', status: 'Signed off', tone: 'success', payment: 'Released $164.60', meta: 'Nov 17 · signed off · $164.60 released', code: 'V57' },
    { when: 'Mon, Nov 10', job: 'Drain clearing', area: 'Marana', status: 'Signed off', tone: 'success', payment: 'Released $211.97', meta: 'Nov 10 · signed off · $211.97 released' },
  ],
};

/**
 * V11 Job list — Figma J2 mobile 216:7053, web 216:7361 (B7 masters 211:24527 / 211:24528; Empty / Loading / Error
 * 110:16550… / 110:16791…). P0, the Jobs tab's main page: the side nav's / tab bar's Jobs opens it.
 * Web: "Jobs" with "Upcoming, active and completed jobs", Export (no screen yet: disabled), Upcoming · 3 / Active · 1 /
 * Completed · 42 chips, then a When / Job / Area / Status / Payment table. Phone: the chips (Completed without a count,
 * as drawn) and HC/Task Rows. Figma's phone tab bar has Earnings active and its rows a "DIY" tag: here Jobs is active
 * and the tags are left off (a pro's job isn't DIY).
 * The chips switch the list. Figma draws rows for Upcoming only; Active and Completed show V08's and V16's jobs.
 * Review change: a "Problem with a job?" card under the list opens V49 Open a dispute and V52 Report a homeowner, the
 * two Jobs pages that are built (Figma reaches them from job detail, V12). Rows open the job's page (water heater →
 * V12 / V13 on-site, estimate visit → V32, the signed-off faucet → V57 Rate the homeowner); the water heater's area is
 * Phoenix, as on V12 (Figma's V11 said Mesa). "More in Jobs" opens Plan subscribers (V43) and Warranty callbacks (V20).
 * States: ?state=empty ("No jobs yet", the note's link to Requests isn't built), loading, error (Try again → default).
 */
/** Review change: a new pro who isn't live yet sees the tab empty (ProNotLivePage) instead of the sample data */
export default function JobListScreen(props: ScreenProps) {
  // Review change: the menu's People (?view=people), everyone at the properties the pro works at
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'people') return <ProPeoplePage />;
  // Review change: the Jobs menu's Job Templates (?view=templates, _pro-templates.tsx)
  if (view === 'templates') return <ProTemplatesPage />;
  return inProSetup() ? <ProNotLivePage active="jobs" title="Jobs" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, the jobs homeowners book with you show up here." /> : <JobList {...props} />;
}

function JobList(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const [tab, setTab] = useState<Tab>('upcoming');
  const mobile = device === 'mobile';
  // Review change: the requests this pro won from the homeowner's side come first
  const live = useLiveRequests();
  const won = live
    .filter((r) => r.state === 'won')
    .map((r): Job & { tab: Tab } => {
      const done = r.p.stage === 'done';
      const active = r.p.phase >= 3 && !done;
      const next = nextVisit(r.p);
      const when = next?.when ?? r.p.visit?.when ?? 'Visit not set';
      return { tab: done ? 'completed' : active ? 'active' : 'upcoming', when, job: r.p.title, area: 'Phoenix', status: done ? 'Signed off' : active ? { 'in-progress': next?.status === 'Booked' ? 'Back Later' : 'Working', 'sign-off': 'Being checked', disputed: 'Needs a fix' }[r.p.stage as string] ?? 'Working' : 'Confirmed', tone: r.p.stage === 'disputed' ? 'warning' : 'success', payment: done ? 'Released' : 'Held', meta: `${[when, !done && visitCount(r.p, next)].filter(Boolean).join(' · ')} · ${done ? 'signed off' : 'payment held'}`, code: 'V12', query: `job=${r.id}` };
    });
  // Prototype: Marty chooses this pro for the water heater flush, so there's a job both sides share
  const flush = live.find((r) => r.id === 'Q-3109' && r.state === 'quoted');
  useDemoActions(
    flush
      ? [
          {
            label: 'Homeowner Chooses You',
            onClick: () => {
              const when = `${flush.mine.earliest}, 8–10 AM`;
              setProjectState(flush.id, (s) => withLog({ ...s, chosen: PRO_NAME, booked: { when, method: 'Visa ending 4242' } }, `You chose ${PRO_NAME}`, `Visit ${when}`));
              navigate(`${screenPath('V12', 'pro')}?${from ? `from=${from}&` : ''}job=${flush.id}&tab=plan`);
            },
          },
        ]
      : [],
  );
  const jobs = [...won.filter((j) => j.tab === tab), ...JOBS[tab]];
  const upcoming = JOBS.upcoming.length + won.filter((j) => j.tab === 'upcoming').length;
  const jobTo = (j: Job) => {
    if (!j.code) return undefined;
    const q = [from ? `from=${from}` : '', j.query ?? ''].filter(Boolean).join('&');
    return `${screenPath(j.code, 'pro')}${q ? `?${q}` : ''}`;
  };

  const chips = (
    <div className="hc-pro-chips" role="group" aria-label="Show jobs">
      <ProChip label={`Upcoming · ${upcoming}`} selected={tab === 'upcoming'} onClick={() => setTab('upcoming')} />
      <ProChip label={`Active · ${1 + won.filter((j) => j.tab === 'active').length}`} selected={tab === 'active'} onClick={() => setTab('active')} />
      <ProChip label={mobile ? 'Completed' : 'Completed · 42'} selected={tab === 'completed'} onClick={() => setTab('completed')} />
    </div>
  );

  const stateContent =
    screenState === 'empty' ? (
      <StateBlock title="No jobs yet" body="Booked jobs show up here." />
    ) : screenState === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load your jobs"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : screenState === 'loading' ? (
      <>
        <SkeletonCard label="Loading jobs" />
        <SkeletonCard label="Loading jobs" />
        <SkeletonCard label="Loading jobs" />
      </>
    ) : null;

  const note = tab === 'completed' && <p className="hc-small hc-muted">Latest 2 of 42 completed jobs</p>;

  // Review change: the way to the two Jobs pages that are built (job detail, V12, isn't)
  const problem = !stateContent && (
    <ProCard title="Problem with a job?">
      <p className="hc-small hc-muted">Open a dispute about payment or a change order, or report a homeowner to trust and safety.</p>
      <div className="hc-pro-buttons">
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V49', 'pro')}${keep}`)}>
          Open a dispute
        </Button>
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V52', 'pro')}${keep}`)}>
          Report a homeowner
        </Button>
      </div>
    </ProCard>
  );
  const more = !stateContent && (
    <ProCard title="More in Jobs">
      <div className="hc-pro-buttons">
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V11', 'pro')}?view=templates${from ? `&from=${from}` : ''}`)}>
          Job templates
        </Button>
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V43', 'pro')}${keep}`)}>
          Plan subscribers
        </Button>
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V20', 'pro')}${keep}`)}>
          Warranty callbacks
        </Button>
      </div>
    </ProCard>
  );

  if (mobile) {
    return (
      <ProAppMobilePage active="jobs" appTitle="Jobs">
        <h1 className="hc-visually-hidden">Jobs</h1>
        {chips}
        {stateContent ?? (
          <>
            <div className="hc-v11-rows">
              {jobs.map((j) => (
                <TaskRow key={j.when + j.job} title={j.job} meta={j.meta} to={jobTo(j)} />
              ))}
            </div>
            {note}
          </>
        )}
        {more}
        {problem}
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="jobs"
      title="Jobs"
      subtitle="Upcoming, active and completed jobs"
      breadcrumb={<ConsoleBreadcrumb parent="Jobs" current={null} />}
      actions={
        <Button variant="secondary" disabled title={NOT_BUILT}>
          Export
        </Button>
      }
    >
      {chips}
      {stateContent ?? (
        <>
          <ProTable
            head={['When', 'Job', 'Area', 'Status', 'Payment']}
            rows={jobs.map((j) => {
              const to = jobTo(j);
              return [
                j.when,
                to ? (
                  <Link key="j" className="hc-v11-link hc-focus-ring" to={to}>
                    {j.job}
                  </Link>
                ) : (
                  j.job
                ),
                j.area,
                <StatusPill key="s" label={j.status} tone={j.tone} />,
                j.payment,
              ];
            })}
          />
          {note}
        </>
      )}
      {more}
      {problem}
    </ProAppWebPage>
  );
}
