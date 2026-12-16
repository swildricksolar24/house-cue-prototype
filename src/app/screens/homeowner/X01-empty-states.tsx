import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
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

/**
 * Review change: on web (inside a table) the empty state is compact: a round icon instead of the big illustration
 * placeholder, a short title and sentence, and the buttons side by side at their own width. Mobile keeps the Figma
 * layout (illustration, full-width buttons).
 */
function EmptyBlock({
  illustration,
  icon,
  title,
  body,
  children,
  heading = 'h4',
}: {
  illustration?: string;
  /** Web: the round icon shown instead of the illustration */
  icon?: IconName;
  title: string;
  body: string;
  children?: ReactNode;
  heading?: 'h4' | 'large-bold';
}) {
  if (icon)
    return (
      <div className="hc-x01-empty hc-x01-empty--web">
        <span className="hc-x01-empty__icon" aria-hidden>
          <Icon name={icon} size={28} />
        </span>
        <div className="hc-x01-empty__text">
          <h3 className="hc-large-bold">{title}</h3>
          <p className="hc-medium hc-muted">{body}</p>
        </div>
        {children && <div className="hc-x01-empty__actions">{children}</div>}
      </div>
    );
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
  const mobile = device === 'mobile';
  const heading = mobile ? 'h4' : 'large-bold';

  /** The empty state for the jobs list, decided by the data: no jobs ever → First use; Past filter empty → Filtered to
   *  nothing (text only); nothing upcoming or active → All done */
  const jobsEmpty =
    jobs.length === 0 ? (
      <EmptyBlock
        illustration="Illustration: empty toolbox"
        icon={mobile ? undefined : 'tasks'}
        title="No projects yet"
        body="When you book a pro, your projects show up here."
        heading={heading}
      >
        <Button fullWidth={mobile} onClick={requestService}>
          Request a service
        </Button>
      </EmptyBlock>
    ) : filter === 'past' ? (
      <EmptyBlock icon={mobile ? undefined : 'search'} title="No past projects" body="Projects you finish show up here." heading={heading}>
        <Button variant="link" onClick={() => (device === 'mobile' ? setFilter('upcoming') : flow.go('C40'))}>
          {device === 'mobile' ? 'See upcoming projects' : 'See all projects'}
        </Button>
      </EmptyBlock>
    ) : (
      <EmptyBlock
        icon={mobile ? undefined : 'success'}
        title="You’re caught up"
        body="No projects need you right now. We’ll let you know when something comes up."
        heading={heading}
      >
        <Button fullWidth={mobile} onClick={requestService}>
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

  /** Review change: on web each page's empty state sits in that page's table, full width: the column headers stay, the
   *  empty state fills the body (My jobs: Job / Vendor / Status as on C40; Documents: Document / Type / For / Details as
   *  on C24) */
  const emptyTable = (id: string, title: string, columns: string[], empty: ReactNode) => (
    <section className="hc-x01-section" aria-labelledby={id}>
      <h2 id={id} className="hc-large-bold">
        {title}
      </h2>
      <div className="hc-x01-table-wrap">
        <table className="hc-x01-table" aria-labelledby={id}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={columns.length}>
                <div className="hc-x01-table__empty">{empty}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header="home" tab="jobs">
        {kindSwitch}
        <h1 className="hc-h3">My projects</h1>
        <ChipGroup role="radiogroup" aria-label="Show projects">
          {FILTERS.map((f) => (
            <Chip
              key={f.id}
              role="radio"
              aria-checked={filter === f.id}
              selected={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </Chip>
          ))}
        </ChipGroup>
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
      <div className="hc-web">
        <h1 className="hc-h2">Empty states</h1>
        {kindSwitch}
        {emptyTable('hc-x01-jobs', 'My projects (C40)', ['Project', 'Vendor', 'Status'], jobsEmpty)}
        {emptyTable(
          'hc-x01-docs',
          'Document vault (C24)',
          ['Document', 'Type', 'For', 'Details'],
          <EmptyBlock
            icon="document"
            title="No documents yet"
            body="Upload receipts, manuals and warranties, or connect your email to bring them in."
            heading="large-bold"
          >
            <Button onClick={() => flow.go('C95', '?tab=documents')}>Upload a document</Button>
            <Button variant="secondary" onClick={() => flow.go('C44')}>
              Connect email
            </Button>
          </EmptyBlock>,
        )}
      </div>
    </WebShell>
  );
}
