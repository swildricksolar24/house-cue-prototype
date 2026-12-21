import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ExplainedTitle } from '../../shells/Explainer';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Radio } from '../../../components/Radio/Radio';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { ComboBox } from '../../../components/ComboBox/ComboBox';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Select } from '../../../components/Select/Select';
import { ConversationsList } from '../../messages/ConversationsList';
import { convosForTask, useMessagesChanged } from '../../messages/store';
import { useFlow } from '../../prototype/flow';
import { newHomeowner, shortName, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { homeTab } from './_home-links';
import { findPlanTask } from './_saved-tasks';
import { taskOrigin } from './_finding-pros';
import { usePropertyMenu } from './_property-menu';
import {
  addDays,
  countedLabel,
  dayLabel,
  editTask,
  HISTORY_DONE,
  iconForSystem,
  linkKey,
  linkLabel,
  linkTask,
  linkType,
  REMIND_OPTIONS,
  repeatLabel,
  setAttachments,
  setNotes,
  setPriority,
  setRemind,
  setSchedule,
  SYSTEM_NAMES,
  TODAY,
  unlinkTask,
  useLinkables,
  useStepFiles,
  useStepsDone,
  useTask,
  useTasks,
  type HistoryWhat,
  type LinkKind,
  type RepeatUnit,
  type Task as TaskT,
  type TaskAttachment,
  type TaskEdit,
} from './_tasks';
import { PriorityButtons } from './_task-fields';
import { AttachmentsEditor, fromFile } from './_task-attachments';
import { NotesPopup, RecordNotes } from './_record-notes';
import { EditTaskDialog, TaskDialog, type TaskDialogKind } from './_task-dialogs';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { PageTabs, type PageTab } from './_page-tabs';
import './C79-portfolio-dashboard.css';
import './_item-dialog.css';
import './C12-task-detail.css';

/**
 * C12 Task detail — one screen, three journey variants:
 * - "Task detail" (J1 Home record step 2): Figma mobile 216:15078, web 216:16677
 * - "Guide step with footnote credit" (Community contributions step 4): mobile 300:32261, web 300:33124
 * - "Suggest a change (sheet)" (Community contributions step 5): mobile sheet 300:32329, web dialog 300:33277
 */

const TITLE = 'Replace HVAC filter';
const SAFETY = 'Turn the system off at the thermostat before you open the filter door.';

type GuideStep = { text: string; fn?: { mark: string; credit: string } };

const guideSteps: GuideStep[] = [
  { text: 'Turn the system off at the thermostat.' },
  {
    text: 'Open the filter door by the return vent in the hallway. Press the door in before turning the latch; it sticks on older units.',
    fn: { mark: '¹', credit: 'Thanks to Marty M.' },
  },
  { text: 'Note the airflow arrow, then slide the old filter out.' },
  {
    text: 'Slide in the new 16×25×1 filter with the arrow pointing toward the unit, and close the door.',
    fn: { mark: '²', credit: 'Thanks to Zephyrline HVAC' },
  },
  { text: 'Turn the system back on and mark the task done.' },
];

const changeTypes = ['Change the text', 'Add a warning', 'Add a tip', 'Add a photo'];

export default function TaskDetail({ variant }: ScreenProps) {
  if (variant === 'Guide step with footnote credit') return <Guide />;
  if (variant === 'Suggest a change (sheet)') return <Guide withSuggest />;
  return <Task />;
}

const safety = (
  <Banner tone="warning" title="Safety first">
    {SAFETY}
  </Banner>
);

function copyPart(name: string) {
  try {
    void navigator.clipboard?.writeText(name);
  } catch {
    /* clipboard unavailable */
  }
}

/* ---------- Task detail ---------- */

const LINK_ICON: Record<LinkKind, IconName> = { Appliance: 'devices', Project: 'orders', 'Service plan': 'service', Document: 'document', 'Budget item': 'dollar-sign' };

/** Review change (task page): each History entry's icon */
const HISTORY_ICON: Record<HistoryWhat, IconName> = {
  Done: 'check',
  Skipped: 'schedule',
  Snoozed: 'clock',
  'Turned off': 'close',
  'Turned on': 'check',
  'Schedule changed': 'calendar',
  'Priority changed': 'tasks',
  Added: 'plus',
  Edited: 'edit',
  'Notes changed': 'edit',
  'Files changed': 'document',
  Linked: 'link',
  Unlinked: 'link',
};

type Todo = { label: string; detail?: string; done?: boolean; icon?: IconName; onClick: () => void };

/** Review change (task page): What to do, the task's next steps in order (numbered, ticked once done), each opening where it's done */
function WhatToDo({ steps, className }: { steps: Todo[]; className: string }) {
  const row = (s: Todo, lead: ReactNode) => (
    <button type="button" className="hc-c12-todo__row hc-focus-ring" onClick={s.onClick}>
      {lead}
      <span className="hc-c12-todo__label hc-medium">{s.label}</span>
      {s.detail && <span className="hc-small hc-muted hc-c12-todo__detail">{s.detail}</span>}
      <Icon name="arrow-back" size={16} className="hc-c12-todo__go" />
    </button>
  );
  return (
    <Card className={className} padding="large" gap={2} aria-labelledby="hc-c12-todo-title">
      <ExplainedTitle k="task-todo">
        <h2 id="hc-c12-todo-title" className="hc-large-bold">
          What to Do
        </h2>
      </ExplainedTitle>
      <ol className="hc-c12-todo">
        {steps.map((s, i) => (
          <li key={s.label} className={s.done ? 'is-done' : undefined}>
            {row(
              s,
              <span className="hc-c12-todo__no" aria-hidden>
                {s.done ? <Icon name="check" size={16} /> : i + 1}
              </span>,
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

type ActionRow = { label: string; icon: IconName; onClick: () => void; danger?: boolean };

/** Review change (task page): Actions, every one in sight (was a More menu): Mark done first, then the rest, Turn off last */
function ActionsCard({ main, rows, className }: { main?: { label: string; onClick: () => void }; rows: ActionRow[]; className: string }) {
  return (
    <Card className={className} padding="large" gap={3} aria-labelledby="hc-c12-actions-title">
      <ExplainedTitle k="task-actions">
        <h2 id="hc-c12-actions-title" className="hc-large-bold">
          Actions
        </h2>
      </ExplainedTitle>
      {main && (
        <Button fullWidth onClick={main.onClick}>
          {main.label}
        </Button>
      )}
      <ul className="hc-c12-actions">
        {rows.map((r) => (
          <li key={r.label}>
            <button type="button" className={['hc-c12-actions__row hc-focus-ring', r.danger && 'hc-c12-actions__row--danger'].filter(Boolean).join(' ')} onClick={r.onClick}>
              <Icon name={r.icon} size={20} />
              <span className="hc-medium">{r.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const REPEAT_PRESETS: { key: string; every: number; unit: RepeatUnit; label: string }[] = [
  { key: '1-week', every: 1, unit: 'week', label: 'Every week' },
  { key: '1-month', every: 1, unit: 'month', label: 'Every month' },
  { key: '3-month', every: 3, unit: 'month', label: 'Every 3 months' },
  { key: '6-month', every: 6, unit: 'month', label: 'Every 6 months' },
  { key: '1-year', every: 1, unit: 'year', label: 'Every year' },
];
const repeatKey = (r: TaskT['repeat']) => {
  if (!r) return 'once';
  const key = `${r.every}-${r.unit}`;
  return !r.days?.length && !r.until && !r.times && REPEAT_PRESETS.some((p) => p.key === key) ? key : 'custom';
};
const editOf = (t: TaskT): TaskEdit => ({
  title: t.title,
  type: t.type,
  system: t.system,
  icon: t.icon,
  notes: t.notes ?? '',
  attachments: t.attachments,
  due: t.due,
  repeat: t.repeat,
  remind: t.remind ?? null,
  priority: t.priority,
});

/**
 * Review change: a task's page (Tasks, docs/tasks-and-projects.md): any task from the Tasks store (_tasks.ts), the
 * maintenance plan's (with its item, steps, safety note and part) or yours, a reminder or a follow-up. Review change (laid
 * out like an appliance's page): the title with an edit pencil and its status, the facts as chips under it, More and Mark
 * done at the right; What to Do, the next steps in order, each opening where it's done; then tabs with counts: Overview
 * (Details, each changed in place, and Other links), Steps (ticked off as you go, a photo or video on each, then Need a
 * part?), Files (notes, files and links, and the steps' photos), Conversations and History. Previous and Next go through
 * the list it was opened from. Mark done returns to where it was opened with ?done=<id>.
 */
function Task() {
  const [params] = useSearchParams();
  const { task: found } = useTask(params.get('task'));
  const { task: fallback } = useTask('hvac-filter');
  const t = found ?? fallback;
  if (!t) return null;
  // A new task's page starts fresh (no banner or open pop-up from the one before)
  return <TaskPage key={t.id} t={t} />;
}

function TaskPage({ t }: { t: TaskT }) {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  const { tasks } = useTasks();
  const linkables = useLinkables();
  useMessagesChanged();
  const [dialog, setDialog] = useState<TaskDialogKind | 'edit' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const origin = taskOrigin(params);
  // Review change: a task opened from a property keeps the property's side menu (Tasks highlighted)
  const propertyMenu = usePropertyMenu({ active: 'plan' });
  const id = t.id;
  const d = findPlanTask(id);
  const steps = useStepsDone(id);
  const stepFiles = useStepFiles(id);

  const checkFirst = /electrical|outlet|gfci|switch|light fixture|thermostat/i.test(`${d?.item ?? t.system} ${t.title}`);
  const doItMyself = () => (checkFirst ? flow.go('C92', `?task=${id}${origin.carry}`) : flow.go('C26', `?task=${id}`));
  // Hire a pro opens a New project filled in from the maintenance plan's task; your own task starts a blank one
  const hirePro = () => (d ? flow.go('C13', `?task=${id}${origin.carry}`) : flow.go('C13', '?from=plan'));
  // Review change: back to where the task was opened: a property's Tasks tab, or Tasks
  const markDone = () => (params.get('from') === 'property' ? navigate(homeTab('plan', `&done=${id}`)) : flow.go('C11', `?done=${id}`));
  const startCheckUp = () => flow.go('C61', `?task=${id}`);
  const projectLink = t.project ?? t.links.find((l) => l.kind === 'Project');
  const applianceLink = t.links.find((l) => l.kind === 'Appliance');
  const servicePlan = () => flow.go('C69');
  const wantsPlan = !t.off && t.type === 'Upkeep' && !!t.repeat && !t.links.some((l) => l.kind === 'Service plan');

  // Review change: a step of What to Do can open one of the tabs below (and bring it into view)
  const goTab = (tab: string, focus?: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true },
    );
    window.setTimeout(() => {
      // A field to change (Set a reminder: Remind Me), or the tab itself, brought into view
      const field = focus ? document.querySelector<HTMLElement>(focus) : null;
      if (field) return (field.scrollIntoView({ behavior: 'smooth', block: 'center' }), field.focus({ preventScroll: true }));
      document.querySelector('.hc-c12-page .hc-c79-tabs, .hc-c12-host .hc-section-switcher, #hc-c79-tabpanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const total = d?.steps.length ?? 0;
  const ticked = steps.done.filter((i) => i < total).length;
  const allTicked = total > 0 && ticked === total;
  const docCount = t.attachments.length + stepFiles.all.length;
  const filesStep: Todo = {
    label: t.kind === 'Pro' ? 'Add photos for the pro' : t.kind === 'DIY' ? 'Add a photo when you’re done' : 'Add photos or documents',
    detail: docCount ? `${docCount} added` : t.kind === 'Pro' ? 'Helps pros quote' : 'Optional',
    done: docCount > 0,
    onClick: () => goTab('documents'),
  };

  // What to Do: the steps that get this task done, in order
  let todo: Todo[] = [];
  if (t.off) {
    todo = [{ label: 'Turn it back on', detail: 'It’s off your list', onClick: () => setDialog('off') }];
  } else if (t.type === 'Follow-up' || t.project) {
    todo = [
      ...(projectLink ? [{ label: 'Open the project', detail: projectLink.ref, onClick: () => navigate(projectLink.to) }] : []),
      ...(projectLink ? [{ label: 'Message the pro', onClick: () => navigate(projectLink.to) }] : []),
      filesStep,
      { label: 'Mark it done', onClick: markDone },
    ];
  } else if (t.kind === 'DIY' && d) {
    todo = [
      { label: 'Watch how it’s done', detail: checkFirst ? 'Safety check first' : 'Video coach', onClick: doItMyself },
      ...(d.part ? [{ label: `Get the part: ${d.part.name.split(',')[0]}`, detail: d.part.price.replace(/^about /, ''), onClick: () => goTab('steps') }] : []),
      ...(total ? [{ label: 'Follow the steps', detail: `${ticked} of ${total}`, done: allTicked, onClick: () => goTab('steps') }] : []),
      filesStep,
    ];
  } else if (t.kind === 'Pro') {
    todo = [{ label: 'Get quotes from pros', detail: d?.cost.split(' for ')[0], onClick: hirePro }, filesStep, { label: 'Mark it done after the visit', onClick: markDone }];
  } else if (t.kind === 'Check-up') {
    todo = [{ label: 'Start the check-up', detail: d?.time, onClick: startCheckUp }, filesStep];
  } else {
    todo = [
      ...(!t.due ? [{ label: 'Set a due date', detail: 'Someday for now', onClick: () => setDialog('schedule') }] : t.remind == null ? [{ label: 'Set a reminder', detail: 'None yet', onClick: () => goTab('overview', '#hc-c12-remind') }] : []),
      filesStep,
      { label: 'Mark it done', onClick: markDone },
    ];
  }

  const mainAction = t.off ? { label: 'Turn On', onClick: () => setDialog('off') } : { label: 'Mark Done', onClick: markDone };
  const actionRows: ActionRow[] = [
    ...(!t.off ? [{ label: 'Snooze…', icon: 'clock' as IconName, onClick: () => setDialog('snooze') }] : []),
    ...(!t.off && t.repeat && t.due ? [{ label: 'Skip This Time…', icon: 'schedule' as IconName, onClick: () => setDialog('skip') }] : []),
    { label: 'Change Schedule…', icon: 'calendar', onClick: () => setDialog('schedule') },
    { label: 'Link To…', icon: 'link', onClick: () => setDialog('link') },
    ...(!t.off && !t.project && t.type !== 'Reminder' ? [{ label: 'Get a Pro', icon: 'users' as IconName, onClick: hirePro }] : []),
    ...(!t.off && d && total > 0 ? [{ label: 'Do It Myself', icon: 'tasks' as IconName, onClick: doItMyself }] : []),
    ...(t.kind === 'Check-up' && !t.off ? [{ label: 'Start Check-Up', icon: 'checklist' as IconName, onClick: startCheckUp }] : []),
    ...(wantsPlan ? [{ label: 'Get a Service Plan', icon: 'service' as IconName, onClick: servicePlan }] : []),
    ...(!t.off ? [{ label: 'Turn Off…', icon: 'close' as IconName, danger: true, onClick: () => setDialog('off') }] : []),
  ];

  // Review change: Previous and Next through the list (Tasks' order: by the date shown, turned-off ones last)
  const at = tasks.findIndex((x) => x.id === id);
  const prev = at > 0 ? tasks[at - 1] : undefined;
  const next = at >= 0 && at < tasks.length - 1 ? tasks[at + 1] : undefined;
  const openTask = (x: TaskT) => {
    const search = new URLSearchParams(params);
    search.set('task', x.id);
    navigate({ search: search.toString() }, { replace: true });
    window.scrollTo(0, 0);
  };
  const pageStep = (x: TaskT | undefined, dir: 'Previous' | 'Next') => {
    const name = x ? `${dir}: ${x.title}` : `No ${dir.toLowerCase()} task`;
    return (
      <button type="button" className={`hc-item-steps__btn hc-item-steps__btn--${dir.toLowerCase()} hc-focus-ring`} disabled={!x} aria-label={name} title={name} onClick={() => x && openTask(x)}>
        <Icon name="arrow-back" size={20} />
      </button>
    );
  };
  const pager = at >= 0 && tasks.length > 1 && (
    <nav className="hc-item-steps" aria-label="Other tasks">
      {pageStep(prev, 'Previous')}
      <span className="hc-small hc-item-steps__count" aria-live="polite">
        {at + 1} of {tasks.length}
      </span>
      {pageStep(next, 'Next')}
    </nav>
  );

  const card = (extra?: string) => ['hc-c12-card', extra, mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ');

  // Review change: Details, each changed right here as on an appliance's page (was Schedule with Change, the item's card
  // and Linked with Link to…)
  const lastDone = t.history.find((h) => h.what === 'Done');
  const [itemName, ...modelParts] = (d?.item ?? t.system).split(' · ');
  const savedTask = id.includes('~');
  const itemModel = fresh && !savedTask ? '' : modelParts.join(' · ');
  const remindValue = !t.due || t.remind == null ? 'none' : String(t.remind);
  const repeatValue = repeatKey(t.repeat);
  const repeatOptions = [
    { value: 'once', label: 'Once' },
    ...REPEAT_PRESETS.map((p) => ({ value: p.key, label: p.label })),
    ...(repeatValue === 'custom' ? [{ value: 'custom', label: repeatLabel(t.repeat) }] : []),
    { value: 'more', label: 'More options…' },
  ];
  const projectOptions = linkables.Project.map((p) => ({ value: p.id, label: p.title, detail: [p.ref, p.detail].filter(Boolean).join(' · ') }));
  const pickProject = (v: string) => {
    const was = t.links.find((l) => l.kind === 'Project');
    if (was?.id === v) return;
    if (was) unlinkTask(fresh, id, was);
    const p = linkables.Project.find((x) => x.id === v);
    if (p) linkTask(fresh, id, p);
    setNote(p ? `Linked ${linkLabel(p)}.` : was ? `Unlinked ${linkLabel(was)}.` : null);
  };
  const readOnly = (label: string, value: ReactNode, sub?: ReactNode) => (
    <div className="hc-c12-field">
      <span className="hc-c12-field__label">{label}</span>
      <span className="hc-c12-field__value">{value}</span>
      {sub && <span className="hc-small hc-muted">{sub}</span>}
    </div>
  );
  // Review change: Priority, Due Date, Repeats and Reminder under the title, each changed in place (they were in Details)
  const scheduleStrip = (
    <div className={mobile ? 'hc-c12-schedule hc-c12-schedule--mobile' : 'hc-c12-schedule'} role="group" aria-label="Priority and schedule">
          <div className="hc-c12-field" role="group" aria-labelledby="hc-c12-priority-label">
            <span id="hc-c12-priority-label" className="hc-c12-field__label">
              Priority
            </span>
            <PriorityButtons compact value={t.priority} onChange={(p) => setPriority(fresh, t, p)} />
          </div>
          {t.off ? (
            readOnly('Due Date', 'Turned off', 'Turn it on to set a date')
          ) : (
            <DatePicker
              label="Due Date"
              value={t.due ?? ''}
              placeholder="Someday"
              today={new Date(`${TODAY}T12:00`)}
              helper={t.snoozed ? `Snoozed to ${dayLabel(t.snoozed)}` : !t.due ? 'No due date' : undefined}
              onValueChange={(v) => {
                if ((v || null) === t.due) return;
                setSchedule(fresh, t, v || null, t.repeat, t.remind);
                setNote(v ? `Due ${dayLabel(v)}.` : 'No due date now.');
              }}
            />
          )}
          <Select
            label="Repeats"
            options={repeatOptions}
            value={repeatValue}
            helper={t.repeat ? countedLabel(t.repeat) : undefined}
            onValueChange={(v) => {
              if (v === 'more') return setDialog('schedule');
              if (v === 'custom' || v === repeatValue) return;
              const p = REPEAT_PRESETS.find((x) => x.key === v);
              setSchedule(fresh, t, t.due, p ? { every: p.every, unit: p.unit, from: t.repeat?.from ?? 'done' } : null, t.remind);
            }}
          />
          <Select
            label="Reminder"
            id="hc-c12-remind"
            options={REMIND_OPTIONS.map((o) => ({ value: o.days == null ? 'none' : String(o.days), label: o.label }))}
            value={remindValue}
            disabled={!t.due}
            helper={!t.due ? 'Set a due date first' : t.remind != null ? dayLabel(addDays(t.snoozed ?? t.due, -t.remind)) : undefined}
            onValueChange={(v) => setRemind(fresh, t, v === 'none' ? null : Number(v))}
          />
    </div>
  );
  const detailsCard = (
    <Card className={card()} padding="large" gap={4} aria-labelledby="hc-c12-details-title">
      <ExplainedTitle k="task-schedule">
        <h2 id="hc-c12-details-title" className="hc-large-bold">
          Details
        </h2>
      </ExplainedTitle>
      <div className="hc-c12-fields hc-c12-fields--details">
        {/* A maintenance plan task is its appliance's: it opens the appliance; your own task's appliance can change */}
        {/* Review change: Appliance and Project first, both dropdowns; the care plan's appliance and a booked project are
            locked (the plan or the pro set them), with a link under each to open it */}
        {d ? (
          <ComboBox
            label="Appliance"
            options={[{ value: itemName, label: itemName }]}
            value={itemName}
            disabled
            helper={
              <span className="hc-c12-locked">
                {itemModel && <span>{itemModel} · Set by its care plan</span>}
                {!itemModel && <span>Set by its care plan</span>}
                {applianceLink && (
                  <Button variant="link" onClick={() => navigate(applianceLink.to)}>
                    Open the {itemName}
                  </Button>
                )}
              </span>
            }
          />
        ) : (
          <ComboBox
            label="Appliance"
            options={SYSTEM_NAMES(fresh).map((n) => ({ value: n, label: n }))}
            noneLabel="None"
            value={t.system}
            searchPlaceholder="Search appliances"
            onValueChange={(v) => {
              if (v === t.system) return;
              editTask(fresh, t, { ...editOf(t), system: v, icon: v ? iconForSystem(v, fresh) : t.icon });
              setNote(v ? `Now for the ${v}.` : 'No appliance now.');
            }}
          />
        )}
        {t.project ? (
          <ComboBox
            label="Project"
            options={[{ value: t.project.title, label: t.project.title }]}
            value={t.project.title}
            disabled
            helper={
              <span className="hc-c12-locked">
                <span>With a pro</span>
                <Button variant="link" onClick={() => navigate(t.project!.to)}>
                  Open the project
                </Button>
              </span>
            }
          />
        ) : (
          <ComboBox
            label="Project"
            options={projectOptions}
            noneLabel="None"
            value={t.links.find((l) => l.kind === 'Project')?.id ?? ''}
            searchPlaceholder="Search projects"
            onValueChange={pickProject}
          />
        )}
        {t.kind && readOnly('Who Does It', t.kind === 'Check-up' ? 'You (a check-up)' : t.kind === 'DIY' ? 'You (DIY)' : 'A pro', d ? `${d.time} · ${d.cost}` : undefined)}
        {readOnly('Last Done', lastDone ? dayLabel(lastDone.date, true) : 'Not yet', lastDone ? (lastDone.by === 'You' ? 'By you' : lastDone.by) : undefined)}
        {readOnly('From', t.source, t.ref)}
      </div>
    </Card>
  );

  // Other links: service plans, documents and budget items (the appliance and project are in Details)
  const otherLinks = t.links.filter((l) => l.kind !== 'Appliance' && l.kind !== 'Project');
  const linkedCard = (
    <Card className={card()} padding="large" gap={3} aria-labelledby="hc-c12-linked-title">
      <div className="hc-c12-card-head">
        <ExplainedTitle k="task-linked">
          <h2 id="hc-c12-linked-title" className="hc-large-bold">
            Other Links
          </h2>
        </ExplainedTitle>
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setDialog('link')}>
          Link to…
        </Button>
      </div>
      {otherLinks.length === 0 ? (
        <p className="hc-medium hc-muted">Link a service plan, document or budget item.</p>
      ) : (
        <ul className="hc-c12-links">
          {otherLinks.map((l) => (
            <li key={linkKey(l)} className="hc-c12-link">
              <span className="hc-c12-link__icon" aria-hidden>
                <Icon name={LINK_ICON[l.kind]} size={20} />
              </span>
              <button type="button" className="hc-c12-link__body hc-focus-ring" onClick={() => navigate(l.to)}>
                <span className="hc-small hc-muted">
                  {linkType(l)}
                  {l.ref ? ` · ${l.ref}` : ''}
                </span>
                <span className="hc-medium-semibold">{l.title}</span>
                {l.detail && <span className="hc-small hc-muted">{l.detail}</span>}
              </button>
              <button
                type="button"
                className="hc-c12-link__remove hc-focus-ring"
                aria-label={`Unlink ${l.title}`}
                title="Unlink"
                onClick={() => {
                  unlinkTask(fresh, id, l);
                  setNote(`Unlinked ${linkLabel(l)}.`);
                }}
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  // Steps ticked off as you go (saved for the visit, cleared when it's done), the safety note first; a photo or video can
  // go on each step; once every step is ticked, Mark done is offered right there
  const stepsCard = d && total > 0 && (
    <Card className={card('hc-c12-steps')} padding="large" gap={3} aria-labelledby="hc-c12-steps-title">
      <div className="hc-c12-card-head">
        <ExplainedTitle k="task-steps">
          <h2 id="hc-c12-steps-title" className="hc-large-bold">
            Steps
          </h2>
        </ExplainedTitle>
        {ticked > 0 && (
          <Button variant="tertiary" size="small" onClick={steps.reset}>
            Clear Ticks
          </Button>
        )}
      </div>
      {d.safety && (
        <Banner tone="warning" title="Safety first">
          {d.safety}
        </Banner>
      )}
      <div className="hc-c12-progress">
        <span className="hc-small hc-muted" id="hc-c12-progress-label">
          {ticked} of {total} done
        </span>
        <span className="hc-c12-progress__bar" role="progressbar" aria-labelledby="hc-c12-progress-label" aria-valuemin={0} aria-valuemax={total} aria-valuenow={ticked}>
          <span style={{ width: `${(ticked / total) * 100}%` }} />
        </span>
      </div>
      <ol className="hc-c12-checklist">
        {d.steps.map((s, i) => (
          <li key={s} className={steps.done.includes(i) ? 'is-done' : undefined}>
            <Checkbox
              label={
                <>
                  <span className="hc-c12-checklist__no">{i + 1}.</span> {s}
                </>
              }
              checked={steps.done.includes(i)}
              onChange={() => steps.toggle(i)}
            />
            <StepMedia i={i} files={stepFiles.of(i)} onChange={(list) => stepFiles.set(i, list)} />
          </li>
        ))}
      </ol>
      {allTicked && !t.off && (
        <div className="hc-c12-alldone" role="status">
          <Icon name="success" size={20} />
          <p className="hc-medium">
            <span className="hc-medium-semibold">All steps done.</span> Mark it done to log it{t.repeat ? ' and set the next one' : ''}.
          </p>
          <Button size="small" onClick={markDone}>
            Mark Done
          </Button>
        </div>
      )}
    </Card>
  );
  const partCard =
    d?.part && (
      <Card className={card('hc-c12-card--part')} padding="large" gap={3}>
        <h2 className="hc-large-bold">Need a part?</h2>
        <p className="hc-medium hc-muted">
          {d.part.name} · {d.part.price} from our parts partner. HouseCue may earn a commission.
        </p>
        <div className="hc-c12-part-actions">
          <Button>Buy from partner ↗</Button>
          <Button variant="secondary" onClick={() => copyPart(d.part!.name)}>
            Copy part number
          </Button>
        </div>
      </Card>
    );

  const todoCard = <WhatToDo steps={todo} className={card('hc-c12-todo-card')} />;
  const actionsCard = <ActionsCard main={mobile ? undefined : mainAction} rows={actionRows} className={card('hc-c12-actions-card')} />;
  // Review change: Notes as on rooms, appliances and projects (_record-notes.tsx); the task's own note is the first row
  const noteTarget = { kind: 'task' as const, id: t.id, name: t.title };
  const noteSeed = { text: t.notes ?? '', date: t.history.find((h) => h.what === 'Notes changed')?.date, onChange: (text: string) => setNotes(fresh, t, text) };
  const notesCard = <RecordNotes target={noteTarget} seed={noteSeed} explainer="task-notes" className={card()} />;
  const convos = convosForTask(id, fresh, applianceLink?.id, projectLink?.id);
  const tabs: PageTab[] = [
    {
      id: 'overview',
      label: 'Overview',
      content: mobile ? (
        <div className="hc-c12-panel">
          {todoCard}
          {actionsCard}
          {detailsCard}
          {notesCard}
          {linkedCard}
        </div>
      ) : (
        <div className="hc-c12-overview">
          <div className="hc-c12-panel">
            {todoCard}
            {detailsCard}
            {notesCard}
            {linkedCard}
          </div>
          <aside className="hc-c12-overview__side">{actionsCard}</aside>
        </div>
      ),
    },
    ...(stepsCard
      ? [
          {
            id: 'steps',
            label: 'Steps',
            count: `${ticked}/${total}`,
            content: (
              <div className="hc-c12-panel">
                {stepsCard}
                {partCard}
              </div>
            ),
          },
        ]
      : []),
    {
      id: 'documents',
      label: 'Documents',
      count: docCount,
      content: (
        <div className="hc-c12-panel">
          <DocumentsCard t={t} fresh={fresh} className={card()} stepFiles={stepFiles.all} onStep={() => goTab('steps')} />
        </div>
      ),
    },
    {
      id: 'conversations',
      label: 'Conversations',
      count: convos.length,
      content: (
        <div className="hc-c12-panel">
          <ConversationsList convos={convos} empty="No conversations with pros about this task yet. Quotes you ask for on it show up here." />
        </div>
      ),
    },
    { id: 'history', label: 'History', count: t.history.length, content: <div className="hc-c12-panel">{<HistoryCard t={t} className={card()} />}</div> },
  ];

  const pill = <StatusPill label={t.status} tone={t.tone} />;
  const noteBanner = note && (
    <Banner tone="success" title={note} onClose={() => setNote(null)}>
      {' '}
    </Banner>
  );
  const done = (m: string) => {
    setDialog(null);
    setNote(m);
  };
  const dialogEl =
    dialog === 'edit' ? (
      <EditTaskDialog task={t} fresh={fresh} onDone={done} onCancel={() => setDialog(null)} />
    ) : (
      dialog && <TaskDialog kind={dialog} task={t} fresh={fresh} onDone={done} onCancel={() => setDialog(null)} />
    );
  const tabsEl = <PageTabs tabs={tabs} label="Task sections" />;
  const pencil = (
    <Button variant="tertiary" size="small" icon="edit" aria-label="Edit task" title="Edit task" className="hc-c12-pencil" onClick={() => setDialog('edit')} />
  );
  if (mobile) {
    return (
      <MobileShell
        className="hc-c12-host"
        header={{
          title: 'Task',
          action: pencil,
        }}
        bottom={<BottomActions primaryLabel={mainAction.label} onPrimary={mainAction.onClick} />}
      >
        <h1 className="hc-h3">{t.title}</h1>
        <div className="hc-c12-row hc-c12-row--between">
          {pill}
          {pager}
        </div>
        {scheduleStrip}
        {noteBanner}
        {tabsEl}
        {dialogEl}
        <NotesPopup target={noteTarget} seed={noteSeed} />
      </MobileShell>
    );
  }

  return (
    <WebShell nav={origin.nav} section={origin.nav === 'house' ? propertyMenu.menu : undefined}>
      <div className="hc-c12-web hc-c12-page">
        <div className="hc-c12-crumbs">
          {/* Review change: the breadcrumb ends with the task's number (T-5102); its name is the title below */}
          <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={origin.trail} current={t.ref} />
        </div>
        <div className="hc-c12-head">
          <div className="hc-c12-web__title">
            <h1 className="hc-h2">{t.title}</h1>
            {pencil}
            {pill}
          </div>
          {pager}
        </div>
        {scheduleStrip}
        {noteBanner}
        {tabsEl}
      </div>
      {dialogEl}
      <NotesPopup target={noteTarget} seed={noteSeed} />
      {origin.nav === 'house' && propertyMenu.panel}
    </WebShell>
  );
}

/** Review change (task page): a photo or video's small picture (a video shows its first frame with a play mark) */
function MediaThumb({ a }: { a: TaskAttachment }) {
  if (a.kind === 'image' && a.url) return <img src={a.url} alt="" />;
  if (isVideo(a) && a.url)
    return (
      <>
        <video src={a.url} muted preload="metadata" />
        <span className="hc-c12-media__play" aria-hidden>
          <Icon name="play" size={16} />
        </span>
      </>
    );
  return (
    <span className="hc-c12-media__icon" aria-hidden>
      <Icon name={isVideo(a) ? 'play' : 'document'} size={20} />
    </span>
  );
}
const isVideo = (a: TaskAttachment) => /\.(mp4|mov|m4v|webm|avi)$/i.test(a.name);

/**
 * Review change (task page): a step's photos and videos, beside the step (e.g. the vent before and after); + adds one.
 * Opening one shows it large with Replace and Remove.
 */
function StepMedia({ i, files, onChange }: { i: number; files: TaskAttachment[]; onChange: (list: TaskAttachment[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<TaskAttachment | null>(null);
  const pick = async (list: FileList | null) => {
    const f = list?.[0];
    if (input.current) input.current.value = '';
    if (!f) return;
    const was = replacing.current;
    replacing.current = null;
    const a = await fromFile(f, was ?? undefined);
    onChange(was ? files.map((x) => (x.id === was ? a : x)) : [...files, a]);
    if (was) setView(a);
  };
  const browse = (id: string | null) => {
    replacing.current = id;
    input.current?.click();
  };
  return (
    <div className="hc-c12-media">
      {files.map((a, n) => (
        <button key={a.id} type="button" className="hc-c12-media__thumb hc-focus-ring" aria-label={`Open ${isVideo(a) ? 'video' : 'photo'} ${n + 1} of step ${i + 1}: ${a.name}`} title={a.name} onClick={() => setView(a)}>
          <MediaThumb a={a} />
        </button>
      ))}
      <button ref={addBtn} type="button" className="hc-c12-media__add hc-focus-ring" aria-label={`Add a photo or video to step ${i + 1}`} title="Add a photo or video" onClick={() => browse(null)}>
        <Icon name="plus" size={20} />
      </button>
      <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => void pick(e.target.files)} />
      {view && (
        <MediaViewer
          a={view}
          caption={`Step ${i + 1}`}
          onClose={() => setView(null)}
          onReplace={() => browse(view.id)}
          onRemove={() => {
            onChange(files.filter((x) => x.id !== view.id));
            setView(null);
            // the photo is gone: back to the step's +
            window.setTimeout(() => addBtn.current?.focus(), 0);
          }}
        />
      )}
    </div>
  );
}

/** Review change (task page): one photo or video, large, with Replace and Remove (a pop-up on the web, a sheet on a phone) */
function MediaViewer({ a, caption, onClose, onReplace, onRemove }: { a: TaskAttachment; caption: string; onClose: () => void; onReplace: () => void; onRemove: () => void }) {
  const mobile = usePrototype().device === 'mobile';
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('.hc-dialog-close, button')?.focus();
    return () => back?.focus?.();
  }, []);
  const body = (
    <div
      ref={box}
      className={mobile ? 'hc-c12-sheet hc-c12-viewer' : 'hc-c12-dialog hc-c12-viewer'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hc-c12-viewer-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') (e.stopPropagation(), onClose());
      }}
    >
      <DialogClose onClick={onClose} />
      <h2 id="hc-c12-viewer-title" className="hc-h4">
        {caption}
      </h2>
      <div className="hc-c12-viewer__media">
        {a.kind === 'image' && a.url ? (
          <img src={a.url} alt={a.name} />
        ) : isVideo(a) && a.url ? (
          <video src={a.url} controls aria-label={a.name} />
        ) : (
          <p className="hc-medium hc-muted">This preview isn’t kept after a reload. Replace it to see it here.</p>
        )}
      </div>
      <p className="hc-small hc-muted">{a.name}</p>
      <div className="hc-c12-dialog__actions">
        <Button variant="tertiary" leadingIcon="delete" onClick={onRemove}>
          Remove
        </Button>
        <Button variant="secondary" onClick={onReplace}>
          Replace
        </Button>
      </div>
    </div>
  );
  if (mobile)
    return createPortal(
      <div className="hc-c12-overlay">
        <button type="button" className="hc-c12-scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
        {body}
      </div>,
      box.current?.closest('.hc-c12-host') ?? document.querySelector('.hc-c12-host') ?? document.body,
    );
  return createPortal(<div className="hc-c12-viewer-layer">{body}</div>, document.body);
}

/**
 * Review change (task page): Notes, on Overview (were with the files): what to remember next time, changed in place.
 * The same Notes card could go on an appliance's and a room's Overview.
 */
/** Review change: Documents (was Notes & Files; as an appliance's Documents tab): photos, videos, documents and links, then the steps' photos and videos */
function DocumentsCard({ t, fresh, className, stepFiles, onStep }: { t: TaskT; fresh: boolean; className: string; stepFiles: { step: number; a: TaskAttachment }[]; onStep: () => void }) {
  return (
    <Card className={className} padding="large" gap={4} aria-labelledby="hc-c12-docs-title">
      <ExplainedTitle k="task-attachments">
        <h2 id="hc-c12-docs-title" className="hc-large-bold">
          Documents
        </h2>
      </ExplainedTitle>
      <section className="hc-c12-sub" aria-label="Photos, videos, documents and links">
        <AttachmentsEditor label={null} value={t.attachments} onChange={(list) => setAttachments(fresh, t, list)} />
      </section>
      {stepFiles.length > 0 && (
        <section className="hc-c12-sub" aria-labelledby="hc-c12-stepfiles-sub">
          <div className="hc-c12-sub__head">
            <h3 id="hc-c12-stepfiles-sub" className="hc-medium-semibold">
              From the Steps ({stepFiles.length})
            </h3>
            <Button variant="tertiary" size="small" onClick={onStep}>
              Open Steps
            </Button>
          </div>
          <ul className="hc-c12-stepfiles__list">
            {stepFiles.map(({ step, a }) => (
              <li key={a.id} className="hc-c12-stepfiles__item">
                <span className="hc-c12-media__thumb hc-c12-media__thumb--still">
                  <MediaThumb a={a} />
                </span>
                <span className="hc-medium">{a.name}</span>
                <span className="hc-small hc-muted">Step {step + 1}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}

/** Review change: History as a timeline, each entry with its icon; filtered to what was done (done, skipped, snoozed…) or changed */
function HistoryCard({ t, className }: { t: TaskT; className: string }) {
  const navigate = useNavigate();
  const [show, setShow] = useState<'all' | 'done' | 'changes'>('all');
  const doneList = t.history.filter((h) => HISTORY_DONE.includes(h.what));
  const changes = t.history.filter((h) => !HISTORY_DONE.includes(h.what));
  const list = show === 'done' ? doneList : show === 'changes' ? changes : t.history;
  const filters: { id: typeof show; label: string; n: number }[] = [
    { id: 'all', label: 'All', n: t.history.length },
    { id: 'done', label: 'Done and Skipped', n: doneList.length },
    { id: 'changes', label: 'Changes', n: changes.length },
  ];
  return (
    <Card className={className} padding="large" gap={3} aria-labelledby="hc-c12-history-title">
      <ExplainedTitle k="task-history">
        <h2 id="hc-c12-history-title" className="hc-large-bold">
          History
        </h2>
      </ExplainedTitle>
      {t.history.length === 0 ? (
        <p className="hc-medium hc-muted">Nothing yet. Each time it’s done, skipped, snoozed or changed shows here.</p>
      ) : (
        <>
          <ChipGroup role="group" aria-label="Show">
            {filters.map((f) => (
              <Chip key={f.id} size="small" selected={show === f.id} onClick={() => setShow(f.id)}>
                {f.label} ({f.n})
              </Chip>
            ))}
          </ChipGroup>
          {list.length === 0 ? (
            <p className="hc-medium hc-muted">{show === 'done' ? 'Not done or skipped yet.' : 'No changes yet.'}</p>
          ) : (
            <ol className="hc-c12-timeline">
              {list.map((h, i) => (
                <li key={`${h.date}-${h.what}-${i}`} className={HISTORY_DONE.includes(h.what) ? 'is-done' : undefined}>
                  <span className="hc-c12-timeline__icon" aria-hidden>
                    <Icon name={HISTORY_ICON[h.what]} size={16} />
                  </span>
                  <div className="hc-c12-timeline__body">
                    <p className="hc-medium">
                      <span className="hc-medium-semibold">{h.what}</span> · {dayLabel(h.date, true)}
                      {h.by ? ` · ${h.by === 'You' ? 'you' : h.by}` : ''}
                    </p>
                    {h.note && <p className="hc-small hc-muted">{h.note}</p>}
                    {h.project && (
                      <Button variant="link" size="small" onClick={() => navigate(h.project!.to)}>
                        {linkLabel(h.project)}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Card>
  );
}

/* ---------- Community guide (step with footnote credit) + Suggest a change ---------- */

function Guide({ withSuggest = false }: { withSuggest?: boolean }) {
  const { device } = usePrototype();
  const flow = useFlow();
  /** Mobile shows one step at a time; Figma draws step 2 */
  const [index, setIndex] = useState(1);
  const step = guideSteps[index];
  const fresh = useNewUser() === 'homeowner';
  // Guide: "Suggest a change" opens the sheet (next journey step). Sheet: Cancel / scrim go back to the guide.
  const suggest = withSuggest ? undefined : flow.goNext;

  const sheet = withSuggest && <SuggestChange device={device} onSend={flow.goNext} onCancel={flow.goBack} />;

  if (device === 'mobile') {
    return (
      <MobileShell
        className="hc-c12-host"
        header={{ title: 'Guide' }}
        bottom={
          <BottomActions
            primaryLabel="Next step"
            onPrimary={() => setIndex((i) => Math.min(i + 1, guideSteps.length - 1))}
            secondaryLabel="Previous step"
            onSecondary={() => setIndex((i) => Math.max(i - 1, 0))}
          />
        }
      >
        <h1 className="hc-h3">{TITLE}</h1>
        <div className="hc-c12-row">
          <StatusPill label="Community-improved" tone="info" />
          <p className="hc-small hc-muted">
            Step {index + 1} of {guideSteps.length}
          </p>
        </div>
        <div className="hc-c12-step">
          <p className="hc-c12-step__text">
            {step.text}
            {step.fn && <span className="hc-c12-fn"> {step.fn.mark}</span>}
          </p>
          {step.fn && (
            <div className="hc-c12-footnotes">
              <p className="hc-small hc-muted">
                {step.fn.mark} {step.fn.credit}
              </p>
            </div>
          )}
          <Button variant="link" onClick={suggest}>
            Suggest a change
          </Button>
        </div>
        {safety}
        <p className="hc-small hc-muted">Community edits are checked by the Care Library agent and approved by HouseCue before they appear.</p>
        {sheet}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="plan" className="hc-c12-host">
      <div className="hc-c12-web">
        <div className="hc-c12-web__title">
          <h1 className="hc-h2">{TITLE}</h1>
          <StatusPill label="DIY" tone="info" />
          <StatusPill label="Community-improved" tone="info" />
        </div>
        <div className="hc-c12-web__cols">
          <div className="hc-c12-web__main">
            <Card className="hc-c12-card" padding="large" gap={3}>
              <h2 className="hc-large-bold">Steps</h2>
              {guideSteps.map((s, i) => (
                <div key={i} className={['hc-c12-gstep', i === 1 && 'hc-c12-gstep--active'].filter(Boolean).join(' ')}>
                  <p className="hc-medium">
                    {i + 1}. {s.text}
                    {s.fn && <span className="hc-c12-fn"> {s.fn.mark}</span>}
                  </p>
                  <Button variant="link" size="small" onClick={suggest}>
                    Suggest a change
                  </Button>
                </div>
              ))}
              <div className="hc-c12-web-footnotes">
                {guideSteps
                  .filter((s) => s.fn)
                  .map((s) => (
                    <p key={s.fn!.mark} className="hc-small hc-muted">
                      {s.fn!.mark} {s.fn!.credit}
                    </p>
                  ))}
              </div>
            </Card>
            {safety}
          </div>
          <aside className="hc-c12-web__side">
            <Card className="hc-c12-card hc-c12-card--rows" padding="large" gap={3}>
              {/* Review change: for the new homeowner the Item row reads "AC / heat pump" (was "AC / heat pump · Trane
                  XR14", the demo homeowner's unit). The step footnotes' credits are other members' and stay. */}
              <DetailRow label="Item" value={fresh ? 'AC / Heat Pump' : 'AC / Heat Pump · Trane XR14'} />
              <DetailRow label="Time" value="About 15 minutes" />
              <DetailRow label="Cost" value="$12–$25 for the filter" />
            </Card>
            <Card className="hc-c12-card" padding="large" gap={3}>
              <h2 className="hc-large-bold">Community-improved</h2>
              <p className="hc-medium hc-muted">
                3 accepted edits from homeowners and pros. Hover any step and choose Suggest a change; the Care Library agent checks it and
                HouseCue approves before it appears.
              </p>
            </Card>
          </aside>
        </div>
      </div>
      {sheet}
    </WebShell>
  );
}

function SuggestChange({ device, onSend, onCancel }: { device: 'mobile' | 'web'; onSend: () => void; onCancel: () => void }) {
  const [type, setType] = useState(changeTypes[0]);
  const [text, setText] = useState('Filters by the return vent can be 1 or 4 inches thick; check the old one before you buy.');
  const web = device === 'web';
  const creditName = useNewUser() === 'homeowner' ? shortName(newHomeowner()) : 'Marty M.';

  const body: ReactNode = (
    <>
      <h2 className="hc-h4" id="hc-c12-suggest-title">
        Suggest a change to step 2
      </h2>
      <p className="hc-small hc-muted">
        {web
          ? '“Open the filter door by the return vent in the hallway. Press the door in before turning the latch…”'
          : '“Open the filter door by the return vent in the hallway…”'}
      </p>
      <div className={['hc-c12-radios', web && 'hc-c12-radios--row'].filter(Boolean).join(' ')} role="radiogroup" aria-label="Type of change">
        {changeTypes.map((t) => (
          <Radio key={t} name="hc-c12-change" label={t} checked={type === t} onChange={() => setType(t)} />
        ))}
      </div>
      <Input label="Your change" type="multiline" value={text} onValueChange={setText} />
      <p className="hc-small hc-muted">
        {/* Review change: the new homeowner is thanked by their own name, "Lorraine B." (was "Marty M.", the demo
            homeowner) */}
        {`If approved, a footnote on this step thanks you as “${creditName}” If the step text changes later, your name comes off.`}
        {web && ' You can follow it in My contributions.'}
      </p>
    </>
  );

  if (web) {
    return (
      <div className="hc-c12-dialog-layer">
        <div className="hc-c12-dialog" role="dialog" aria-modal="true" aria-labelledby="hc-c12-suggest-title">
          <DialogClose onClick={onCancel} />
          {body}
          <div className="hc-c12-dialog__actions">
            <Button variant="tertiary" onClick={onCancel}>
              Cancel
            </Button>
            <Button onClick={onSend}>Send for review</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="hc-c12-overlay">
      <button type="button" className="hc-c12-scrim" aria-label="Close" onClick={onCancel} />
      <div className="hc-c12-sheet" role="dialog" aria-modal="true" aria-labelledby="hc-c12-suggest-title">
        <button type="button" className="hc-c12-grabber" aria-label="Close" onClick={onCancel} />
        <DialogClose onClick={onCancel} />
        {body}
        <Button size="large" fullWidth onClick={onSend}>
          Send for review
        </Button>
        <Button variant="tertiary" fullWidth onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
