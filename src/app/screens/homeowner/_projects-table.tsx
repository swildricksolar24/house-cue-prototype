import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable, TableActionsRow, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { buildProject, findProjectBase, useProjectStates } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { projectPath, withEdit } from './_project-parts';
import { glanceNav } from './_glance';
import { ProjectFlyout } from './_project-flyout';
import { TaskFlyout } from './_task-flyout';
import { RecordCell, RecordRow, recordTable, TwoLines } from './_record-table';
import { jobIconKind } from './_task-icon';
import { PRIORITY_RANK, TODAY, useTasks, type TaskPriority } from './_tasks';
import { healthOf, type Health } from './_project-watch';
import { endedOn, groupTone, tenantGroup, tenantJobList, type TenantJob } from './_tenant-jobs';
import { useAllProjects, useOpenJob, vendorLine } from './_tenant-jobs-list';

/**
 * Review change (one projects table): the homeowner's Projects, current and past in one table laid out like Tasks:
 * Project · Vendor · When · Status, the search line pinned. Current ones come first, then past ones, newest first and
 * faded; Filter has Progress (Current, Past). It was a card of current projects and a paged card of past ones.
 * The tenant's Projects and the Dashboard card keep TenantJobsList.
 */

type Row = TenantJob & { ref: string; about: string; priority?: TaskPriority; health?: Health };

const DAY = 86_400_000;
const today = Date.parse(TODAY);

/** When as a day, so it sorts by date; none sorts last */
function whenDay(j: TenantJob): number | null {
  const text = `${j.when ?? ''} ${j.next}`;
  if (j.ended) return Date.parse(j.ended);
  if (/yesterday/i.test(text)) return today - DAY;
  if (/tomorrow/i.test(text)) return today + DAY;
  if (/today|just now|on site|\bago\b/i.test(text)) return today;
  return endedOn(j) || null;
}

const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The day first, the rest under it: "Due Nov 28" → Nov 28 / Due; "Thu Nov 20, 8–10 AM" → Thu Nov 20 / 8–10 AM */
function whenLines(text: string): [string, string?] {
  if (/^On site since /.test(text)) return ['Today', text];
  const word = text.match(/^(Due|Fixed|Done|Declined|Paid|Reported|Finish by) (.+)$/);
  if (word) return [upper(word[2]), word[1]];
  const visit = text.match(/^((?:\w{3},? )?[A-Z][a-z]{2} \d{1,2}|Today|Tomorrow), (?!\d{4})(.+)$/);
  return visit ? [visit[1], upper(visit[2])] : [text];
}

/** `only`: just these projects, in this order (a summary box picked) */
export function ProjectsTable({ device, only, actions }: { device: 'web' | 'mobile'; only?: string[]; actions: ReactNode }) {
  const listed = useAllProjects();
  const { persona } = useTenantInvite();
  const states = useProjectStates();
  const edits = useProjectEdits();
  const { all: tasks } = useTasks();
  const openJob = useOpenJob('jobs');
  const navigate = useNavigate();
  const from = useSearchParams()[0].get('tab') === 'jobs' ? 'property' : 'jobs';
  // Review change: a project opens in a flyout over the list (_project-flyout.tsx), one you do yourself that's a task in
  // the task's (`task`: a subtask opened there); its arrows go through the ones found. An emergency opens its page
  const [fly, setFly] = useState<{ id: string; task?: string } | null>(null);
  const [shownIds, setShownIds] = useState<string[]>([]);
  const samples = tenantJobList(persona);
  const all = listed.map((j): Row => {
    // A DIY one still to do is a task (it opens its task page), so it has the task's number
    const task = j.diy?.task ? tasks.find((t) => t.id === j.diy!.task) : undefined;
    if (task) return { ...j, ref: task.ref, about: task.system || 'Task', priority: task.priority };
    const base = findProjectBase(j.id, samples);
    const p = base && withEdit(buildProject(base, states[j.id] ?? {}), edits[j.id]);
    return { ...j, ref: p?.ref ?? '', about: p?.category ?? (j.id === 'emergency' ? 'Emergency' : ''), priority: p?.priority, health: p && healthOf(p) };
  });
  const rows = only ? only.flatMap((id) => all.find((r) => r.id === id) ?? []) : all;
  const when = (r: Row) => r.when ?? r.next;
  const past = (r: Row) => tenantGroup(r) === 'past';
  const vendor = (r: Row) => r.vendor ?? 'Not booked yet';
  const icon = (r: Row) => r.icon ?? jobIconKind(r.title);
  const pill = (r: Row) => <StatusPill label={r.status} tone={groupTone(r)} />;

  const open = (r: Row) => (r.id === 'emergency' ? openJob(r) : setFly({ id: r.id }));
  const flyRow = fly && all.find((r) => r.id === fly.id);
  const nav = fly && glanceNav('project', fly.id, shownIds, (id) => setFly({ id }));
  const close = () => setFly(null);
  // Its page is under Tasks, or the property it was opened on
  const taskCarry = from === 'property' ? '&from=property' : '';
  const flyout =
    flyRow && nav && (flyRow.diy?.task && !flyRow.href ? (
      <TaskFlyout id={fly.task ?? flyRow.diy.task} nav={nav} carry={taskCarry} onOpen={(task) => setFly({ ...fly, task })} onPage={(id) => navigate(`${screenPath('C12')}?task=${id}${taskCarry}`)} onClose={close} />
    ) : (
      <ProjectFlyout row={flyRow} nav={nav} onPage={(tab) => (tab ? navigate(`${projectPath(flyRow.id, from)}&tab=${tab}`) : openJob(flyRow))} onClose={close} />
    ));

  const columns: DataTableColumn<Row>[] = [
    {
      key: 'project',
      label: 'Project',
      className: 'hc-c11-col--task',
      rowHeader: true,
      value: (r) => r.title,
      render: (r) => <RecordCell icon={icon(r)} title={r.title} priority={r.priority} line={[r.ref, r.about].filter(Boolean).join(' · ')} />,
    },
    { key: 'progress', label: 'Progress', hidden: true, filter: true, sortable: false, value: (r) => (past(r) ? 'Past' : 'Current'), render: () => null },
    { key: 'priority', label: 'Priority', hidden: true, filter: true, value: (r) => r.priority, sortValue: (r) => (r.priority ? PRIORITY_RANK[r.priority] : null), render: () => null },
    {
      key: 'vendor',
      label: 'Vendor',
      className: 'hc-c11-col--vendor',
      filter: true,
      value: vendor,
      render: (r) => (r.vendor ? <TwoLines first={r.vendor} second={vendorLine(r.vendor)} /> : <span className="hc-muted">Not booked yet</span>),
    },
    {
      key: 'when',
      label: 'When',
      className: 'hc-c11-col--due',
      value: whenDay,
      orderLabels: ['Oldest first', 'Newest first'],
      sortFirst: -1,
      render: (r) => {
        const [first, second] = whenLines(when(r));
        return <TwoLines first={first} second={second} />;
      },
    },
    // How it's going, as on its page (_project-watch.ts); a finished one just says so under Status
    {
      key: 'health',
      label: 'On Track?',
      filter: true,
      value: (r) => (r.health?.label === 'Done' ? undefined : r.health?.label),
      render: (r) => (r.health && r.health.label !== 'Done' ? <StatusPill label={r.health.label} tone={r.health.tone} /> : <span className="hc-muted">—</span>),
    },
    { key: 'status', label: 'Status', filter: true, value: (r) => r.status, render: pill },
  ];

  if (!rows.length)
    return (
      <>
        <TableActionsRow>{actions}</TableActionsRow>
        <p className="hc-medium hc-muted">Nothing here right now.</p>
      </>
    );
  return (
    <>
    <DataTable<Row>
      {...recordTable}
      id="projects-all"
      label="projects"
      layout={device === 'mobile' ? 'list' : 'table'}
      renderList={(found) => (
        <div className="hc-c40-tenant-list">
          {found.map((r) => (
            <RecordRow key={r.id} icon={icon(r)} title={r.title} priority={r.priority} line={[r.health && /Risk|Off|Needs/.test(r.health.label) && r.health.label, when(r), r.vendor].filter(Boolean).join(' · ')} pill={pill(r)} done={past(r)} onOpen={() => open(r)} />
          ))}
        </div>
      )}
      rows={rows}
      rowKey={(r) => r.id}
      onRowClick={open}
      onShownChange={(found) => setShownIds(found.filter((r) => r.id !== 'emergency').map((r) => r.id))}
      rowClassName={(r) => (past(r) ? 'hc-c40-row--done' : undefined)}
      searchText={(r) => [r.ref, r.about, when(r), vendorLine(r.vendor) ?? ''].join(' ')}
      columns={columns}
      actions={actions}
    />
    {flyout}
    </>
  );
}
