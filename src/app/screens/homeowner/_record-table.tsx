import type { ReactNode } from 'react';
import { onActivateKey } from '../../shells/DialogClose';
import { TaskIcon, type TaskIconKind } from './_task-icon';
import { PriorityMark } from './_task-fields';
import type { TaskPriority } from './_tasks';
import './C40-my-jobs.css';
import './C11-maintenance-calendar.css';

/**
 * Review change (one look for Tasks, Quotes and Projects): what the Quotes and Projects tables share with the Tasks table
 * (C11): its classes and options (the search line pinned while the rows scroll, no card around it), the first cell (icon
 * tile, name, then the priority dot, number and what it's about), the two-line cells, and the phone's rows.
 */
export const recordTable = {
  wrapClassName: 'hc-c40-table-wrap',
  tableClassName: 'hc-c40-table hc-c40-table--tenant hc-c40-table--when-in-job hc-c11-plan-table',
  compactTools: true,
  sticky: true,
  sortButton: true,
} as const;

type RecordInfo = { icon: TaskIconKind; title: string; priority?: TaskPriority; line: string };

const Tile = ({ icon }: { icon: TaskIconKind }) => (
  <span className="hc-c40-job-icon" aria-hidden>
    <TaskIcon kind={icon} />
  </span>
);

/** The first cell: "AC repair" over "● Q-3104 · AC / Heat Pump" */
export function RecordCell({ icon, title, priority, line }: RecordInfo) {
  return (
    <div className="hc-c40-job-cell">
      <Tile icon={icon} />
      <div className="hc-c40-job">
        <span>{title}</span>
        <span className="hc-small hc-muted hc-c11-sub">
          {priority && <PriorityMark priority={priority} />}
          {line}
        </span>
      </div>
    </div>
  );
}

/** A cell with a muted second line, like Tasks' Due (the date, how it repeats) */
export function TwoLines({ first, second }: { first: ReactNode; second?: ReactNode }) {
  return (
    <span className="hc-c11-linked">
      <span>{first}</span>
      {second && <span className="hc-small hc-muted">{second}</span>}
    </span>
  );
}

/** A row on the phone, the same as a task's */
export function RecordRow({ icon, title, priority, line, pill, done, onOpen }: RecordInfo & { pill: ReactNode; done?: boolean; onOpen: () => void }) {
  return (
    <div className={`hc-c40-tenant-row hc-c40-tenant-row--link${done ? ' hc-c40-row--done' : ''}`} onClick={onOpen} onKeyDown={onActivateKey(onOpen)} role="button" tabIndex={0}>
      <Tile icon={icon} />
      <div className="hc-c40-tenant-row__text">
        <p className="hc-medium-semibold">{title}</p>
        <p className="hc-small hc-muted hc-c11-sub">
          {priority && <PriorityMark priority={priority} />}
          {line}
        </p>
      </div>
      {pill}
    </div>
  );
}
