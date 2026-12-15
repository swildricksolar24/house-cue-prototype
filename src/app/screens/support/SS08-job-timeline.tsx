import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import type { ScreenProps } from '../registry';
import { RowLink, SupportPage, supportPath, ticketPath, useCrumb } from './_console';
import { jobById, jobParts, JOBS, useSupportState, type SupportJob } from './_support-data';
import './SS08-job-timeline.css';

/**
 * SS08 Job timeline — Figma web 214:2386 (J3 Support, SW3, SW5). Every event on a job, both sides, then its money and
 * linked records. Opened with ?job= (default J-20931, the water heater repair, as drawn); review change: the cancelled
 * estimate visit on ticket #48213 is J-20917 with its own timeline (Figma reused J-20931 for both); J-20977, a faucet
 * replacement that hasn't started, is the job SS23 cancels. Open ticket opens the job's ticket (hidden when it has
 * none). Record cancellation (SS23) is on for a job that hasn't started; once recorded, the timeline ends with
 * "Cancelled by support for the homeowner".
 * Linked (review change): the vendor opens Vendor 360 (SS07), the rater review opens Verification adjudication (SS25)
 * and a dispute opens the Dispute case workspace (SS09).
 * Review change: from the Jobs nav (no ?job=) the page is the Jobs list, a table like Customer 360's jobs (job, ID, pro,
 * metro, status, amount, updated) with filter chips and their counts; a row opens its timeline (Figma has no list,
 * only the timeline; the job picker it replaces was ours).
 * The verification journey's second step (Figma 486:65526, paused and resumed clock) is this page for J-20931.
 * Breadcrumb: the page it was opened from (?from=), else Support / Job timeline.
 */
export default function JobTimeline({ variant }: ScreenProps) {
  const [params] = useSearchParams();
  // The verification journey's step is the water heater's timeline even without ?job=
  return params.get('job') || variant.includes('paused') ? <Timeline /> : <JobsList />;
}

const FILTERS = ['All', 'Active', 'Disputed', 'Closed'] as const;
type Filter = (typeof FILTERS)[number];

/** The Jobs list: every job, most recently updated first, with its status after any cancellation recorded */
function JobsList() {
  const state = useSupportState();
  const [filter, setFilter] = useState<Filter>('All');
  const when = (j: SupportJob) => (j.updated === 'Today' ? Infinity : Date.parse(`${j.updated} 2026`));
  const rows = JOBS.map((j) => {
    const cancel = state.marks[`cancel:${j.id}`];
    if (!cancel) return j;
    const fee = cancel.split('|')[1];
    return { ...j, status: 'Cancelled', tone: 'neutral' as const, amount: fee === '0' ? 'Hold voided' : `$${fee} late-cancel fee`, updated: 'Today' };
  }).sort((a, b) => when(b) - when(a));
  const group = (j: SupportJob): Filter => (j.status === 'Disputed' ? 'Disputed' : j.status === 'Completed' || j.status === 'Cancelled' ? 'Closed' : 'Active');
  const matches = (j: SupportJob, f: Filter) => f === 'All' || group(j) === f;
  const shown = rows.filter((j) => matches(j, filter));

  return (
    <SupportPage
      active="jobs"
      breadcrumb={useCrumb('Jobs')}
      title="Jobs"
      subtitle="Every job, both sides · open one for its timeline"
    >
      <ChipGroup aria-label="Filter jobs">
        {FILTERS.map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f} · {rows.filter((j) => matches(j, f)).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-ss08-table">
          <thead>
            <tr>
              <th scope="col">Job</th>
              <th scope="col">Pro</th>
              <th scope="col">Metro</th>
              <th scope="col">Status</th>
              <th scope="col">Amount</th>
              <th scope="col">Updated</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((j) => {
              const { pro, metro } = jobParts(j);
              return (
                <tr key={j.id}>
                  <th scope="row">
                    <RowLink to={supportPath('SS08', `?job=${j.id}&from=jobs`)}>
                      <span className="hc-ss08-job">
                        <span>{j.title.charAt(0).toUpperCase() + j.title.slice(1)}</span>
                        <span className="hc-small hc-muted">{j.id}</span>
                      </span>
                    </RowLink>
                  </th>
                  <td>{pro}</td>
                  <td>{metro}</td>
                  <td>
                    <StatusPill label={j.status} tone={j.tone} />
                  </td>
                  <td>{j.amount}</td>
                  <td>{j.updated}</td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={6} className="hc-muted">
                  No jobs match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SupportPage>
  );
}

function Timeline() {
  const [params] = useSearchParams();
  const job = jobById(params.get('job'));
  const state = useSupportState();
  const cancelled = state.marks[`cancel:${job.id}`];
  const events = cancelled
    ? [
        ...job.events.map((e) => ({ ...e, state: 'done' as const })),
        {
          title: `Cancelled by support for the ${cancelled.split('|')[0]}`,
          meta: cancelled.split('|')[1] === '0' ? 'Just now · hold voided in full' : `Just now · $${cancelled.split('|')[1]} late-cancel fee to the vendor`,
          state: 'current' as const,
        },
      ]
    : job.events;
  const linked: { title: string; meta: string; ticket?: string; to?: string }[] = [
    ...job.linked,
    ...(job.vendor360 ? [{ title: 'Vendor', meta: jobParts(job).pro, to: supportPath('SS07', `?from=job&job=${job.id}`) }] : []),
    ...(job.disputeCase ? [{ title: 'Dispute', meta: 'Appeal · senior review', to: supportPath('SS09', `?case=${job.id}&from=job&job=${job.id}`) }] : []),
    ...(job.id === 'J-20931' ? [{ title: 'Verification', meta: 'Rater review · adjudication', to: supportPath('SS25', `?from=job&job=${job.id}`) }] : []),
  ];

  const breadcrumb = useCrumb('Job timeline');

  return (
    <SupportPage
      active="jobs"
      breadcrumb={breadcrumb}
      title={`Job ${job.id} · ${job.title}`}
      subtitle={job.meta}
      actions={
        <>
          <Button
            variant="secondary"
            disabled={!job.scheduled || !!cancelled}
            title={!job.scheduled ? 'Only a job that hasn’t started can be cancelled' : cancelled ? 'Already cancelled' : undefined}
            to={job.scheduled && !cancelled ? supportPath('SS23', `?job=${job.id}&from=job`) : undefined}
          >
            Record cancellation
          </Button>
          {job.ticket && <Button to={ticketPath(job.ticket, `job&job=${job.id}`)}>Open ticket</Button>}
        </>
      }
    >
      <div className="hc-support__cols">
        <Card className="hc-support__col" gap={4}>
          <h2 className="hc-large-bold">Every event, both sides</h2>
          <ol className="hc-ss08-events">
            {events.map((e) => (
              <TimelineStep key={e.title} state={e.state} title={e.title} meta={e.meta} />
            ))}
          </ol>
        </Card>
        <div className="hc-support__side">
          <Card gap={3}>
            <h2 className="hc-large-bold">Money</h2>
            <dl className="hc-support-kv">
              {job.money.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card gap={3}>
            <h2 className="hc-large-bold">Linked</h2>
            <dl className="hc-support-kv">
              {linked.map((l) => (
                <div key={l.title}>
                  <dt>{l.title}</dt>
                  <dd>
                    {l.to ? (
                      <Link to={l.to}>{l.meta}</Link>
                    ) : l.ticket ? (
                      <Link to={ticketPath(l.ticket, `job&job=${job.id}`)}>{l.meta}</Link>
                    ) : (
                      l.meta
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </SupportPage>
  );
}
