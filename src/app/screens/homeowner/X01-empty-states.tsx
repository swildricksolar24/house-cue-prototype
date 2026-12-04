import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './X01-empty-states.css';

/**
 * X01 Empty states — Figma mobile 210:3875 (drawn on C40 My jobs), web 210:3876 (C40 + C24 Document vault).
 * Pattern: optional illustration + title + one sentence + one primary action, no dead ends.
 * Figma draws the First use state; the reviewer switches to the note's other key states (Filtered to nothing, All done)
 * with the small state switch at the top. On mobile the chips filter a small job list, so each state is reached the way
 * a user would reach it.
 */

type Kind = 'first' | 'filtered' | 'done';
type Filter = 'upcoming' | 'active' | 'past';
type Job = {
  title: string;
  meta: string;
  filter: Filter;
  tag: string;
  tone: 'info' | 'success' | 'warning';
};

const KINDS: { id: Kind; label: string }[] = [
  { id: 'first', label: 'First use' },
  { id: 'filtered', label: 'Filtered to nothing' },
  { id: 'done', label: 'All done' },
];

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'active', label: 'Active' },
  { id: 'past', label: 'Past' },
];

/** Sample jobs per state (local; only this screen uses them). First use: none at all. */
const JOBS: Record<Kind, Job[]> = {
  first: [],
  // Has current jobs but none finished yet, so Past is empty
  filtered: [
    {
      title: 'Clean dryer vent',
      meta: 'Thu, Dec 10 · 9–11 AM',
      filter: 'upcoming',
      tag: 'Booked',
      tone: 'info',
    },
    {
      title: 'Repair kitchen faucet',
      meta: 'Saguaro Flow Plumbing · On the way',
      filter: 'active',
      tag: 'In progress',
      tone: 'warning',
    },
  ],
  // Every job is finished: nothing upcoming or active
  done: [
    {
      title: 'AC tune-up',
      meta: 'Done Nov 18',
      filter: 'past',
      tag: 'Done',
      tone: 'success',
    },
    {
      title: 'Replace water heater anode',
      meta: 'Done Oct 30',
      filter: 'past',
      tag: 'Done',
      tone: 'success',
    },
  ],
};

/** The chip each state opens on */
const START: Record<Kind, Filter> = {
  first: 'upcoming',
  filtered: 'past',
  done: 'upcoming',
};

function EmptyBlock({
  illustration,
  title,
  body,
  children,
  heading = 'h4',
}: {
  illustration?: string;
  title: string;
  body: string;
  children?: ReactNode;
  heading?: 'h4' | 'large-bold';
}) {
  return (
    <div className="hc-x01-empty">
      {illustration && <ImagePlaceholder label={illustration} height={160} />}
      <h2 className={heading === 'h4' ? 'hc-h4' : 'hc-large-bold'}>{title}</h2>
      <p className="hc-medium hc-muted">{body}</p>
      {children}
    </div>
  );
}

export default function EmptyStates(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [kind, setKindState] = useState<Kind>('first');
  const [filter, setFilter] = useState<Filter>(START.first);
  const setKind = (k: Kind) => {
    setKindState(k);
    setFilter(START[k]);
  };

  const requestService = () => flow.go('C13');
  const jobs = JOBS[kind];
  const shown = jobs.filter((j) => j.filter === filter);
  const heading = device === 'mobile' ? 'h4' : 'large-bold';

  /** The empty state for the jobs list, decided by the data: no jobs ever → First use; Past filter empty → Filtered to
   *  nothing (text only); nothing upcoming or active → All done */
  const jobsEmpty =
    jobs.length === 0 ? (
      <EmptyBlock
        illustration="Illustration: empty toolbox"
        title="No jobs yet"
        body="When you book a pro, your jobs show up here."
        heading={heading}
      >
        <Button fullWidth onClick={requestService}>
          Request a service
        </Button>
      </EmptyBlock>
    ) : filter === 'past' ? (
      <EmptyBlock title="No past jobs" body="Jobs you finish show up here." heading={heading}>
        <Button variant="link" onClick={() => (device === 'mobile' ? setFilter('upcoming') : flow.go('C40'))}>
          {device === 'mobile' ? 'See upcoming jobs' : 'See all jobs'}
        </Button>
      </EmptyBlock>
    ) : (
      <EmptyBlock title="You’re caught up" body="No jobs need you right now. We’ll let you know when something comes up." heading={heading}>
        <Button fullWidth onClick={requestService}>
          Request a service
        </Button>
      </EmptyBlock>
    );

  const kindSwitch = (
    <div className="hc-x01-kinds" role="radiogroup" aria-label="Empty state to show">
      {KINDS.map((k) => (
        <button
          key={k.id}
          type="button"
          role="radio"
          aria-checked={kind === k.id}
          className={kind === k.id ? 'hc-x01-kind is-selected' : 'hc-x01-kind'}
          onClick={() => setKind(k.id)}
        >
          {k.label}
        </button>
      ))}
    </div>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header="home" tab="jobs">
        {kindSwitch}
        <h1 className="hc-h3">My jobs</h1>
        <div className="hc-x01-chips" role="radiogroup" aria-label="Show jobs">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              className={filter === f.id ? 'hc-x01-chip is-selected' : 'hc-x01-chip'}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        {shown.length > 0 ? (
          <div className="hc-x01-list">
            {shown.map((j) => (
              <TaskRow key={j.title} title={j.title} meta={j.meta} tag={j.tag} tagTone={j.tone} onClick={() => flow.go('C18')} />
            ))}
          </div>
        ) : (
          jobsEmpty
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-x01-web">
        <h1 className="hc-h2">Empty states</h1>
        {kindSwitch}
        <div className="hc-x01-cols">
          <section className="hc-x01-card" aria-labelledby="hc-x01-jobs">
            <p id="hc-x01-jobs" className="hc-large-bold">
              My jobs (C40)
            </p>
            {jobsEmpty}
          </section>
          <section className="hc-x01-card" aria-labelledby="hc-x01-docs">
            <p id="hc-x01-docs" className="hc-large-bold">
              Document vault (C24)
            </p>
            <EmptyBlock
              illustration="Illustration: empty folder"
              title="No documents yet"
              body="Upload receipts, manuals and warranties, or connect your email to bring them in."
              heading="large-bold"
            >
              <Button fullWidth onClick={() => flow.go('C24')}>
                Upload a document
              </Button>
              <Button variant="secondary" fullWidth onClick={() => flow.go('C44')}>
                Connect email
              </Button>
            </EmptyBlock>
          </section>
        </div>
      </div>
    </WebShell>
  );
}
