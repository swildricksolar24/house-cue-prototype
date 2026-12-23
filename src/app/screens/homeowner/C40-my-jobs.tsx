import { useState } from 'react';
import { ExplainedTitle, TabTitle } from '../../shells/Explainer';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { TableAddButton } from '../../../components/DataTable/DataTable';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { useFlow } from '../../prototype/flow';
import { getActiveUser } from '../../prototype/journeys';
import { TenantJobsList, useNoJobsYet } from './_tenant-jobs-list';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { Embedded, useEmbedded } from '../../shells/Embedded';
import { AllPropertiesPage } from './_all-properties';
import { QuotesView, useQuoteRows } from './_quotes';
import { Segments } from './_repeat-picker';
import { AddProjectDialog } from './_add-project-dialog';
import { projectPath } from './_project-parts';
import { SummaryTiles } from '../../../components/SummaryTiles/SummaryTiles';
import { useProjectSummary, useSummaryPick } from './_list-summary';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C40-my-jobs.css';

/** Review change: Past jobs list 5 a page, with a page tracker under them (homeowner and tenant, web and phone) */
const PAST_PAGE_SIZE = 5;

/** C40 My jobs — Figma mobile 211:11348, web 211:11349 (J1 Review & book step 5, Job in progress step 1).
 *  States: ?state=empty|loading|error (109:4106…109:4617), ?state=tenant (tenant view, status only, 272:35989 / 321:75712). */
/**
 * Review change: the homeowner's Projects is shown for all properties (the menu's Projects: one section per property,
 * _all-properties.tsx) and as each property's Projects tab (C95 ?tab=jobs); both show this screen embedded. The tenant's
 * stays its own page.
 */
export default function MyJobs(props: ScreenProps) {
  const embedded = useEmbedded();
  const [params] = useSearchParams();
  const tenant = params.get('state') === 'tenant' || getActiveUser() === 'tenant';
  if (embedded || tenant) return <ProjectsScreen {...props} />;
  return (
    <AllPropertiesPage
      kind="jobs"
      body={
        <Embedded>
          <ProjectsScreen {...props} />
        </Embedded>
      }
    />
  );
}

function ProjectsScreen(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const flow = useFlow();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [params, setParams] = useSearchParams();
  const embedded = useEmbedded();
  // Review change: on a property's Projects tab, New project starts under that property (breadcrumb, Cancel back to the tab)
  const newProject = params.get('tab') === 'jobs' ? '?from=jobs&prop=jobs' : '?from=jobs';
  // On Projects for all properties the page already says Projects, so a property's section shows only New project
  const allView = embedded && params.get('tab') !== 'jobs';
  // Review change: a tenant opening Jobs from their nav gets the tenant view (status only) too, not just ?state=tenant
  const [tenant] = useState(params.get('state') === 'tenant' || getActiveUser() === 'tenant');
  // Review change (quotes and projects are separate): ?view=quotes is the Quotes page (_quotes.tsx), its own item in the
  // side menus; the phone, whose tab bar has no Quotes, switches between the two here
  const quoteCount = useQuoteRows().filter((r) => r.open).length;
  const quotesView = !tenant && params.get('view') === 'quotes';
  const setView = (v: 'projects' | 'quotes') =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (v === 'quotes') next.set('view', 'quotes');
        else next.delete('view');
        next.delete('quote');
        next.delete('show');
        return next;
      },
      { replace: true },
    );
  const views = (
    <Segments<'projects' | 'quotes'>
      label="Show"
      className="hc-c40-views"
      options={[
        { id: 'projects', label: 'Projects' },
        { id: 'quotes', label: `Quotes · ${quoteCount}` },
      ]}
      isOn={(id) => (id === 'quotes') === quotesView}
      onPick={setView}
    />
  );

  // Review change (summary boxes): what needs you, the next visit, who's on site and what's held, over the list; picking
  // one shows only those projects (and not the past ones)
  const groups = useProjectSummary();
  const { picked, pick } = useSummaryPick(groups);
  const only = picked?.rows.map((r) => r.id);
  const summary = <SummaryTiles label="Project summary" tiles={groups} selected={picked?.key} onSelect={pick} />;

  // Review change: Add Project (primary) for work with a vendor you've already picked, and Request Quotes (secondary) for
  // when you haven't, at the end of Projects' search line (the phone: a + and the quote icon). Quotes has only Request Quotes
  const requestQuotes = () => flow.go('C13', newProject);
  const quoteAction = (compact: boolean) => <TableAddButton label="Request Quotes" onClick={requestQuotes} compact={compact} />;
  const projectActions = (compact: boolean) => (
    <>
      <TableAddButton label="Add Project" onClick={() => setAdding(true)} compact={compact} />
      <TableAddButton label="Request Quotes" variant="secondary" compactIcon="quote" onClick={requestQuotes} compact={compact} />
    </>
  );
  const addDialog = adding && (
    <AddProjectDialog
      onAdded={(id) => navigate(`${projectPath(id, params.get('tab') === 'jobs' ? 'property' : 'jobs')}&booked=1`)}
      onQuotes={(typed) => {
        setAdding(false);
        flow.go('C13', typed ? `${newProject}&${typed}` : newProject);
      }}
      onCancel={() => setAdding(false)}
    />
  );
  const empty = (
    <StateBlock
      title="No projects yet"
      body="Know who’s doing the work? Add the project. If not, request quotes and choose a vendor."
    />
  );
  const starts = (
    <div className="hc-c40-starts">
      <Button leadingIcon="plus" fullWidth={device === 'mobile'} onClick={() => setAdding(true)}>
        Add Project
      </Button>
      <Button variant="secondary" fullWidth={device === 'mobile'} onClick={requestQuotes}>
        Request Quotes
      </Button>
    </div>
  );
  const error = (
    <StateBlock
      kind="error"
      title="Couldn’t load your projects"
      body="Check your connection and try again. Nothing was lost."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );
  const loading = (
    <>
      <SkeletonCard label="Loading projects" />
      <SkeletonCard label="Loading projects" />
      <SkeletonCard label="Loading projects" />
    </>
  );
  // Review change: a new homeowner or tenant (prototype/newUser.ts) with nothing yet gets the empty state
  const nothingYet = useNoJobsYet(!tenant);
  const stateContent =
    screenState === 'empty' || nothingYet ? empty : screenState === 'error' ? error : screenState === 'loading' ? loading : null;
  const tenantEmpty = nothingYet && (
    <StateBlock
      title="No projects yet"
      body="Issues you report and the visits for them show up here."
      actionLabel="Report an issue"
      onAction={() => flow.go('C13', '?from=jobs')}
    />
  );

  /* ---------------- Tenant view (status only) ---------------- */
  // Review change: the list is shared with Home's Requests and visits card (_tenant-jobs-list.tsx), so they always match;
  // every row has the job's icon on the left (homeowner and tenant). Review change: on web the When sits under the job's
  // name, like Home's rows (whenInJob), in both cards: Job · Vendor · Status
  if (tenant) {
    if (device === 'mobile') {
      return (
        <MobileShell role="tenant" tab="jobs" header={{ title: 'Projects', showBack: false }} background={tenantEmpty ? 'card' : 'page'}>
          {tenantEmpty || (
            <>
              {/* Review change: current jobs (Upcoming, Active), then Past jobs on their own */}
              <TenantJobsList jobIcons device="mobile" from="jobs" groups={['upcoming', 'active']} />
              <h2 className="hc-large-bold">Past projects</h2>
              <TenantJobsList jobIcons device="mobile" from="jobs" groups={['past']} filters={false} showNote={false} pageSize={PAST_PAGE_SIZE} />
            </>
          )}
        </MobileShell>
      );
    }
    return (
      <WebShell role="tenant" nav="jobs">
        <div className="hc-web">
          {/* Review change: New job (was New request) sits above the card, at the right of the page title */}
          <header className="hc-c40-web__head">
            <h1 className="hc-h2">Projects</h1>
            <Button onClick={() => flow.go('C13', '?from=jobs')}>New project</Button>
          </header>
          {tenantEmpty ? (
            <Card padding="large" gap={1}>
              <div className="hc-c40-stack">{tenantEmpty}</div>
            </Card>
          ) : (
            <>
              {/* Review change: the filters, table and note sit in one card, like Home's Requests and visits: current
                  jobs (Upcoming, Active); Past jobs have a card of their own below */}
              <Card padding="large" gap={3} aria-label="Current projects">
                <TenantJobsList jobIcons whenInJob device="web" from="jobs" newRequest={false} groups={['upcoming', 'active']} />
              </Card>
              {/* Review change: done and not-covered jobs in their own card below the current ones */}
              <Card padding="large" gap={3} aria-labelledby="hc-c40-past-title">
                <h2 id="hc-c40-past-title" className="hc-large-bold">
                  Past projects
                </h2>
                <TenantJobsList jobIcons whenInJob device="web" from="jobs" newRequest={false} groups={['past']} filters={false} showNote={false} pageSize={PAST_PAGE_SIZE} />
              </Card>
            </>
          )}
        </div>
      </WebShell>
    );
  }

  /* ---------------- Homeowner ---------------- */
  // Review change: the homeowner's Jobs page looks like the tenant's, with the same data (_tenant-jobs-list.tsx): current
  // jobs (All / Upcoming / Active filters, then Job · Vendor · Status, the When under the job) in one card, Past jobs in a card of their
  // own. No status-only note (it's written for tenants). The title, New job and the empty / loading / error states stay.
  // It was one card per status (Quotes, In progress, Estimate, Booked, Done, Complete) of task rows.
  if (device === 'mobile') {
    return (
      <MobileShell tab="jobs" header={{ title: quotesView ? 'My quotes' : 'My projects', showBack: false }} background={stateContent && !quotesView ? 'card' : 'page'}>
        {views}
        {quotesView ? (
          <QuotesView device="mobile" actions={quoteAction(true)} />
        ) : stateContent ? (
          <>
            {stateContent}
            {stateContent === empty && starts}
          </>
        ) : (
          <>
            {summary}
            <TenantJobsList owner jobIcons device="mobile" from="jobs" groups={['upcoming', 'active']} filters={false} showNote={false} actions={projectActions(true)} only={only} />
            {!only && (
              <>
                <h2 className="hc-large-bold">Past projects</h2>
                <TenantJobsList owner jobIcons device="mobile" from="jobs" groups={['past']} filters={false} showNote={false} pageSize={PAST_PAGE_SIZE} />
              </>
            )}
          </>
        )}
        {addDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-web">
        {/* Review change: embedded (a property's Projects or Quotes, the menu's) no title on screen (the highlighted menu
            item names it; kept for screen readers), and Add Project and Request Quotes sit at the end of the list's search line */}
        {embedded ? (
          !allView && (
            <TabTitle>
              <h2 className="hc-visually-hidden">{quotesView ? 'Quotes' : 'Projects'}</h2>
            </TabTitle>
          )
        ) : (
          <header className="hc-c40-web__head">
            <ExplainedTitle k={quotesView ? 'quotes' : 'projects'}>
              <h1 className="hc-h2">{quotesView ? 'My quotes' : 'My projects'}</h1>
            </ExplainedTitle>
          </header>
        )}
        {quotesView ? (
          <QuotesView device="web" actions={quoteAction(false)} />
        ) : stateContent ? (
          <Card padding="large" gap={1}>
            <div className="hc-c40-stack">
              {stateContent}
              {stateContent === empty && starts}
            </div>
          </Card>
        ) : (
          <>
            {summary}
            <Card padding="large" gap={3} aria-label="Current projects">
              <TenantJobsList owner jobIcons whenInJob device="web" from="jobs" newRequest={false} groups={['upcoming', 'active']} filters={false} showNote={false} actions={projectActions(false)} only={only} />
            </Card>
            {!only && <Card padding="large" gap={3} aria-labelledby="hc-c40-past-title">
              <h2 id="hc-c40-past-title" className="hc-large-bold">
                Past projects
              </h2>
              <TenantJobsList owner jobIcons whenInJob device="web" from="jobs" newRequest={false} groups={['past']} filters={false} showNote={false} pageSize={PAST_PAGE_SIZE} />
            </Card>}
          </>
        )}
      </div>
      {addDialog}
    </WebShell>
  );
}
