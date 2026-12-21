import { Fragment, useEffect } from 'react';
import type { ComboBoxOption } from '../../../components/ComboBox/ComboBox';
import { ListPicker, makeDetails } from './_form-details';
import { Banner } from '../../../components/Banner/Banner';
import { Icon } from '../../../components/Icon/Icon';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { useExplainer } from '../../shells/Explainer';
import {
  addTask,
  dayLabel,
  editTask,
  iconForSystem,
  linkKey,
  linkLabel,
  linkTask,
  unlinkTask,
  remindLabel,
  REMIND_OPTIONS,
  repeatLong,
  setSchedule,
  setTaskOff,
  skipTask,
  snoozeTask,
  SYSTEM_NAMES,
  TODAY,
  addRepeat,
  repeatLabel,
  WEEKDAYS_SHORT,
  useLinkables,
  type LinkKind,
  type TaskLink,
  type Task,
  type TaskPriority,
  type TaskType,
} from './_tasks';
import { TaskIcon } from './_task-icon';
import { readRepeat, repeatTurnedOn, repeatValue, RepeatPicker } from './_repeat-picker';
import { DueChips, PriorityButtons, PriorityMark, RemindChips, TitleField, TypeButtons } from './_task-fields';
import { NotesAndAttachments, readExtras } from './_task-attachments';

/**
 * Review change: the Tasks pop-ups (docs/tasks-and-projects.md): Add task (on Tasks), and on a task's page Snooze, Skip
 * this time, Change schedule, Turn off and Link to…. All use the shared FormDialog (web: a centred dialog; phone: a
 * bottom sheet). Also the task's icon tile, used by the lists and the Calendar. Not a screen.
 */

/** The task's icon in a tile (the appliance's drawing, or a chat / bell for follow-ups and reminders) */
export function TaskTile({ task, className = 'hc-c40-job-icon' }: { task: Pick<Task, 'icon' | 'glyph'>; className?: string }) {
  return (
    <span className={className} aria-hidden>
      {task.glyph ? <Icon name={task.glyph} size={20} /> : <TaskIcon kind={task.icon} />}
    </span>
  );
}

/* ---------- repeats in a form ---------- */

/** Review change: one field, the repeat picker (_repeat-picker.tsx; was Repeats, Every, Unit and Count the Next One From);
 *  `fromHelp` is the Explainer mode line under Based On */
const repeatField = (fromHelp?: string): FormDialogField => ({
  key: 'repeat',
  label: 'Repeats',
  optional: true,
  field: { kind: 'custom', render: (value, onChange, values) => <RepeatPicker value={value} onChange={onChange} due={values.due} fromHelp={fromHelp} /> },
});

/** Review change: Remind Me (a heads-up before it's due); shown once there's a due date */
const remindField: FormDialogField = {
  key: 'remind',
  label: 'Remind Me',
  field: { kind: 'custom', render: (value, onChange) => <RemindChips value={value} onChange={onChange} /> },
  showIf: (v) => !!v.due,
};
/** Review change: the due date as quick picks (Today, This Weekend, Next Week, Next Month, Someday, Pick a Date…) */
const dueField = (helper?: string): FormDialogField => ({
  key: 'due',
  label: 'Due',
  optional: true,
  field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} helper={helper} /> },
});
/** Review change (design pass): what Add Task will add, by its buttons: "Task · Due Mon, Nov 23 · Every month · ● High priority · 2 attachments" */
function addTaskSummary(v: Record<string, string>) {
  const r = readRepeat(v.repeat);
  const x = readExtras(v.extras);
  const n = x.attachments.length;
  const p = (v.priority || 'Normal') as TaskPriority;
  const items = [
    v.type || 'Task',
    v.due ? `Due ${WEEKDAYS_SHORT[new Date(`${v.due}T12:00`).getDay()]}, ${dayLabel(v.due)}` : 'Someday',
    r && repeatLabel(r),
    <span className="hc-edit-dialog__summary-pri">
      <PriorityMark priority={p} decorative /> {p}
    </span>,
    x.notes.trim() && 'Notes',
    n > 0 && `${n} ${n === 1 ? 'attachment' : 'attachments'}`,
  ].filter(Boolean);
  return items.map((item, i) => (
    <Fragment key={i}>
      {i > 0 && <span aria-hidden>·</span>}
      <span>{item}</span>
    </Fragment>
  ));
}
const readRemind = (v: Record<string, string>) => (v.due ? (REMIND_OPTIONS.find((o) => o.label === v.remind)?.days ?? null) : null);

const safetyNote = (t: Task) =>
  t.safety && (
    <Banner tone="warning" title="This one keeps your home safe">
      {/smoke|carbon/i.test(t.title)
        ? 'Alarms that aren’t tested may not go off in a fire.'
        : /dryer/i.test(t.title)
          ? 'Lint in the vent is a common cause of house fires.'
          : 'Putting it off raises the risk of damage or injury.'}{' '}
      Only skip or put it off if you’re sure.
    </Banner>
  );

/* ---------- the task form: the name and when, then details as you need them ---------- */

/**
 * Review change (simpler Add Task): one column: what needs doing, when (Today, This Weekend, Next Week, Pick a Date…),
 * then Type and Priority as small chips (always showing), then "Add details" as small chips (Appliance, Project, Repeats,
 * Reminder, Notes & Files; Reminder is always offered and asks for a due date when there's none). Appliance and Project open as a search box over the list (ComboBox).
 * Tapping one opens that field in place, above the chips, and the chip goes; a task being edited opens the ones it
 * already uses. Replaces What and When side by side with every field showing at once.
 */
type Detail = 'system' | 'project' | 'remind' | 'repeat' | 'extras';
const details = makeDetails<Detail>([
  { key: 'system', label: 'Appliance', cleared: 'None' },
  { key: 'project', label: 'Project', cleared: '' },
  { key: 'repeat', label: 'Repeats', cleared: repeatValue(null) },
  { key: 'remind', label: 'Reminder', cleared: '1 day before' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
const { isOpen, Block: DetailBlock } = details;
/** A follow-up must have a project, so picking Follow-up shows Project (with no Remove) */
const projectNeeded = (v: Record<string, string>) => v.type === 'Follow-up';
const projectShown = (v: Record<string, string>) => isOpen(v, 'project') || projectNeeded(v);
/** The details a task already uses start open */
function openDetails(v: Record<string, string>, upkeep = false): string {
  const x = readExtras(v.extras);
  return details.used({
    system: !upkeep && !!v.system && v.system !== 'None',
    project: !!v.project,
    remind: !!v.due && !!v.remind && v.remind !== '1 day before' && v.remind !== 'None',
    repeat: !!readRepeat(v.repeat),
    extras: !!x.notes.trim() || x.attachments.length > 0,
  });
}
/** Repeats opened from its chip starts on; Remove takes the place of its switch */
function RepeatOpened({ value, onChange, due, fromHelp }: { value: string; onChange: (v: string) => void; due?: string; fromHelp?: string }) {
  useEffect(() => {
    if (!readRepeat(value)) onChange(repeatTurnedOn(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <RepeatPicker value={value} onChange={onChange} due={due} fromHelp={fromHelp} noSwitch />;
}
function DetailChips({ onChange, values, upkeep }: { value: string; onChange: (v: string) => void; values: Record<string, string>; upkeep: boolean }) {
  return <details.Chips values={values} onChange={onChange} hide={(k) => (k === 'project' && projectNeeded(values)) || (upkeep && k === 'system')} />;
}
function taskFields({ fresh, upkeep, projects, typeHelp, priorityHelp, dueHelp, fromHelp }: { fresh: boolean; upkeep: boolean; projects: ComboBoxOption[]; typeHelp: boolean; priorityHelp?: string; dueHelp?: string; fromHelp?: string }): FormDialogField[] {
  const open = (k: Detail) => (v: Record<string, string>) => isOpen(v, k);
  return [
    { key: 'title', label: 'What Needs Doing', field: { kind: 'custom', render: (value, onChange, _v, error) => <TitleField value={value} onChange={onChange} error={error} /> } },
    // Review change: Type, Priority and Due always showing (small chips), in that order, then the details you've added
    ...(upkeep
      ? []
      : ([
          { key: 'type', label: 'Type', field: { kind: 'custom', render: (value, onChange) => <TypeButtons value={value} onChange={onChange} explain={typeHelp} chips /> } },
        ] as FormDialogField[])),
    { key: 'priority', label: 'Priority', field: { kind: 'custom', render: (value, onChange) => <PriorityButtons value={value} onChange={onChange} help={priorityHelp} chips /> } },
    { key: 'due', label: 'Due', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} helper={dueHelp} short /> } },
    {
      key: 'remind',
      label: 'Remind Me',
      // Review change: offered from the start; with no due date yet it says to pick one (the reminder comes before it)
      showIf: (v) => isOpen(v, 'remind'),
      field: {
        kind: 'custom',
        render: (value, onChange, values, _e, set) => (
          <DetailBlock k="remind" values={values} set={set}>
            <RemindChips value={value} onChange={onChange} />
            {!values.due && <p className="hc-small hc-muted">Pick when it’s due above; the reminder comes that long before.</p>}
          </DetailBlock>
        ),
      },
    },
    ...(upkeep
      ? []
      : ([
          {
            key: 'system',
            label: 'Appliance or System',
            optional: true,
            showIf: open('system'),
            field: {
              kind: 'custom',
              render: (value, onChange, values, _e, set) => (
                <DetailBlock k="system" values={values} set={set}>
                  <ListPicker k="system" label="Appliance or System" search="Search appliances" options={SYSTEM_NAMES(fresh).map((s) => ({ value: s, label: s }))} value={value} onChange={(v) => onChange(v || 'None')} />
                </DetailBlock>
              ),
            },
          },
        ] as FormDialogField[])),
    // Review change: Project is a detail like the others (a follow-up shows it, required); any task can go with one
    {
      key: 'project',
      label: 'Project',
      showIf: projectShown,
      optional: (v) => !projectNeeded(v),
      missingText: 'A follow-up needs a project. Choose one.',
      field: {
        kind: 'custom',
        render: (value, onChange, values, error, set) => (
          <DetailBlock k="project" values={values} set={set} fixed={projectNeeded(values)}>
            <ListPicker k="project" label="Project" search="Search projects" options={projects} value={value} onChange={onChange} error={error} required={projectNeeded(values)} />
          </DetailBlock>
        ),
      },
    },
    {
      key: 'repeat',
      label: 'Repeats',
      optional: true,
      showIf: open('repeat'),
      field: { kind: 'custom', render: (value, onChange, values, _e, set) => <DetailBlock k="repeat" values={values} set={set}><RepeatOpened value={value} onChange={onChange} due={values.due} fromHelp={fromHelp} /></DetailBlock> },
    },
    {
      key: 'extras',
      label: 'Notes and Attachments',
      optional: true,
      showIf: open('extras'),
      field: { kind: 'custom', render: (value, onChange, values, _e, set) => <DetailBlock k="extras" label="Notes & Files" values={values} set={set}><NotesAndAttachments value={value} onChange={onChange} /></DetailBlock> },
    },
    { key: 'more', label: 'Add Details', optional: true, field: { kind: 'custom', render: (value, onChange, values) => <DetailChips value={value} onChange={onChange} values={values} upkeep={upkeep} /> } },
  ];
}

/* ---------- Add task (Tasks page) ---------- */

/** A project in the Project picker: its number and name, then the pro and where it stands */
const projectOption = (p: TaskLink): ComboBoxOption => ({ value: linkLabel(p), label: linkLabel(p), detail: p.detail });

const TYPES: Record<string, TaskType> = { Task: 'Your task', Reminder: 'Reminder', 'Follow-up': 'Follow-up' };

/** Review change: `system` starts Appliance or System on that appliance (Add Task on an appliance's Upcoming tab) */
export function AddTaskDialog({ fresh, system: forSystem, onSaved, onCancel }: { fresh: boolean; system?: string; onSaved: (id: string, title: string) => void; onCancel: () => void }) {
  const linkables = useLinkables();
  const projects = linkables.Project;
  const typeHelp = useExplainer('field-task-type');
  const priorityHelp = useExplainer('field-task-priority');
  const dueHelp = useExplainer('field-due');
  const fromHelp = useExplainer('field-repeat-from');
  // Review change (simpler Add Task): the name and when, then details as you need them (taskFields); on an appliance's
  // Upcoming tab Appliance starts open with that appliance
  const start = { title: '', type: 'Task', project: '', system: forSystem ?? '', due: '', remind: '1 day before', priority: 'Normal', extras: '', repeat: repeatValue(null) };
  return (
    <FormDialog
      title="Add Task"
      submitLabel="Add Task"
      width="wide"
      fields={taskFields({ fresh, upkeep: false, projects: projects.map(projectOption), typeHelp: !!typeHelp, priorityHelp, dueHelp, fromHelp })}
      values={{ ...start, more: openDetails(start) }}
      summary={addTaskSummary}
      after={
        <>
          </>
      }
      onSave={(v) => {
        const type = TYPES[v.type] ?? 'Your task';
        const project = projects.find((p) => linkLabel(p) === v.project);
        const system = v.system && v.system !== 'None' ? v.system : '';
        const id = addTask(fresh, {
          title: v.title,
          type,
          source: 'Added by you',
          system,
          icon: system ? iconForSystem(system, fresh) : 'wrench',
          due: v.due || null,
          repeat: readRepeat(v.repeat),
          links: project ? [project] : [],
          notes: readExtras(v.extras).notes.trim() || undefined,
          remind: readRemind(v),
          priority: (v.priority || 'Normal') as TaskPriority,
          attachments: readExtras(v.extras).attachments,
        });
        onSaved(id, v.title);
      }}
      onCancel={onCancel}
    />
  );
}

/* ---------- Edit task (task page) ---------- */

const TYPE_LABEL: Record<TaskType, string> = { 'Your task': 'Task', Reminder: 'Reminder', 'Follow-up': 'Follow-up', Upkeep: 'Upkeep' };

/**
 * Review change (task page): Edit Task is the Add Task pop-up, filled in: the same headline, What and When, and the summary
 * by its buttons, so a task is changed where it was set up. A maintenance plan task keeps its type and appliance (the plan
 * set them); its name, notes, files, dates and priority are yours to change. Each kind of change is logged in History.
 */
/** Review change: the field Edit Task opens at (an item under the task's title) */
export type EditFocus = 'priority' | 'due' | 'repeat' | 'remind';
const FOCUS_TARGET: Record<EditFocus, string[]> = {
  priority: ['[role="radiogroup"][aria-label="Priority"] [aria-checked="true"]', '[role="radiogroup"][aria-label="Priority"] button'],
  due: ['[role="radiogroup"][aria-label="Due"] [aria-checked="true"]', '[role="radiogroup"][aria-label="Due"] button'],
  repeat: ['.hc-task-detail fieldset input', '.hc-task-detail fieldset select', '.hc-task-detail fieldset button', '.hc-task-detail-chip[data-detail="repeat"]'],
  remind: ['[role="radiogroup"][aria-label="Remind me"] [aria-checked="true"]', '[role="radiogroup"][aria-label="Remind me"] button'],
};

export function EditTaskDialog({ task, fresh, focus, onDone, onCancel }: { task: Task; fresh: boolean; focus?: EditFocus; onDone: (message: string) => void; onCancel: () => void }) {
  // Opened from an item under the title: that field gets focus (and comes into view); Reminder opens its block
  useEffect(() => {
    if (!focus) return;
    const id = window.setTimeout(() => {
      const box = document.querySelector('.hc-edit-dialog');
      const el = FOCUS_TARGET[focus].map((q) => box?.querySelector<HTMLElement>(q)).find(Boolean);
      el?.focus();
      el?.scrollIntoView({ block: 'center' });
    }, 60);
    return () => window.clearTimeout(id);
  }, [focus]);
  const typeHelp = useExplainer('field-task-type');
  const priorityHelp = useExplainer('field-task-priority');
  const dueHelp = useExplainer('field-due');
  const fromHelp = useExplainer('field-repeat-from');
  const upkeep = task.type === 'Upkeep';
  const projects = useLinkables().Project;
  const linked = task.links.find((l) => l.kind === 'Project');
  // Review change (simpler Add Task): the same form, with the details this task uses already open
  const current = {
    title: task.title,
    type: TYPE_LABEL[task.type],
    system: task.system || 'None',
    extras: JSON.stringify({ notes: task.notes ?? '', attachments: task.attachments }),
    due: task.due ?? '',
    remind: remindLabel(task.remind),
    priority: task.priority,
    repeat: repeatValue(task.repeat),
    project: linked ? linkLabel(linked) : '',
  };
  return (
    <FormDialog
      title="Edit Task"
      submitLabel="Save Changes"
      width="wide"
      fields={taskFields({ fresh, upkeep, projects: [...(linked && !projects.some((p) => linkLabel(p) === linkLabel(linked)) ? [linked] : []), ...projects].map(projectOption), typeHelp: !!typeHelp, priorityHelp, dueHelp, fromHelp })}
      values={{ ...current, more: [openDetails(current, upkeep), focus === 'remind' && !openDetails(current, upkeep).split(',').includes('remind') && 'remind'].filter(Boolean).join(',') }}
      summary={addTaskSummary}
      onSave={(v) => {
        const x = readExtras(v.extras);
        const system = upkeep ? task.system : v.system && v.system !== 'None' ? v.system : '';
        editTask(fresh, task, {
          title: v.title.trim() || task.title,
          type: upkeep ? 'Upkeep' : (TYPES[v.type] ?? task.type),
          system,
          icon: upkeep || system === task.system ? task.icon : system ? iconForSystem(system, fresh) : 'wrench',
          notes: x.notes,
          attachments: x.attachments,
          due: v.due || null,
          repeat: readRepeat(v.repeat),
          remind: readRemind(v),
          priority: (v.priority || task.priority) as TaskPriority,
        });
        if ((v.project || '') !== current.project) {
          if (linked) unlinkTask(fresh, task.id, linked);
          const next = projects.find((p) => linkLabel(p) === v.project);
          if (next) linkTask(fresh, task.id, next);
        }
        onDone('Saved your changes.');
      }}
      onCancel={onCancel}
    />
  );
}

/* ---------- a task's pop-ups (task page) ---------- */

export type TaskDialogKind = 'snooze' | 'skip' | 'schedule' | 'off' | 'link';

export function TaskDialog({ kind, task, fresh, onDone, onCancel }: { kind: TaskDialogKind; task: Task; fresh: boolean; onDone: (message: string) => void; onCancel: () => void }) {
  const dueHelp = useExplainer('field-due');
  const fromHelp = useExplainer('field-repeat-from');
  if (kind === 'snooze') return <SnoozeDialog task={task} fresh={fresh} onDone={onDone} onCancel={onCancel} />;
  if (kind === 'skip') {
    const next = task.repeat && task.due ? addRepeat(task.due, task.repeat) : null;
    return (
      <FormDialog
        title="Skip This Time?"
        description={`Skips the ${task.due ? dayLabel(task.due) : ''} one. ${next ? `The next one is due ${dayLabel(next, true)}.` : ''}`}
        fields={[]}
        values={{}}
        submitLabel="Skip"
        after={safetyNote(task)}
        onSave={() => {
          skipTask(fresh, task);
          onDone(next ? `Skipped. Next one is due ${dayLabel(next, true)}.` : 'Skipped.');
        }}
        onCancel={onCancel}
      />
    );
  }
  if (kind === 'schedule')
    return (
      <FormDialog
        title="Change Schedule"
        width="wide"
        fields={[dueField(dueHelp), remindField, repeatField(fromHelp)]}
        values={{ due: task.due ?? '', remind: remindLabel(task.remind), repeat: repeatValue(task.repeat) }}
        onSave={(v) => {
          const repeat = readRepeat(v.repeat);
          setSchedule(fresh, task, v.due || null, repeat, readRemind(v));
          onDone(`Schedule changed: ${v.due ? `due ${dayLabel(v.due, true)}` : 'no due date'}, ${repeatLong(repeat, v.due || null).toLowerCase()}.`);
        }}
        onCancel={onCancel}
      />
    );
  if (kind === 'off')
    return task.off ? (
      <FormDialog
        title="Turn On This Task?"
        description="It goes back on your list with its schedule."
        fields={[]}
        values={{}}
        submitLabel="Turn On"
        onSave={() => {
          setTaskOff(fresh, task, false);
          onDone('Turned on. It’s back on your list.');
        }}
        onCancel={onCancel}
      />
    ) : (
      <FormDialog
        title="Turn Off This Task?"
        description={`It stops ${task.repeat ? 'repeating' : 'reminding you'} and shows as Turned off at the end of your list. Its history stays, and you can turn it back on.`}
        fields={[]}
        values={{}}
        submitLabel="Turn Off"
        submitVariant="destructive"
        after={safetyNote(task)}
        onSave={() => {
          setTaskOff(fresh, task, true);
          onDone('Turned off.');
        }}
        onCancel={onCancel}
      />
    );
  return <LinkDialog task={task} fresh={fresh} onDone={onDone} onCancel={onCancel} />;
}

const SNOOZE: Record<string, number> = { '3 days': 3, '1 week': 7, '2 weeks': 14, '1 month': 30 };
function SnoozeDialog({ task, fresh, onDone, onCancel }: { task: Task; fresh: boolean; onDone: (m: string) => void; onCancel: () => void }) {
  const from = task.snoozed ?? (task.due && task.due > TODAY ? task.due : TODAY);
  return (
    <FormDialog
      title="Snooze Task"
      description={`Moves this one later, counted from ${from === TODAY ? 'today' : dayLabel(from)}. ${task.repeat ? 'The repeat stays as it is.' : ''}`}
      fields={[
        { key: 'for', label: 'Snooze For', field: { kind: 'select', options: [...Object.keys(SNOOZE), 'Other number of days'] }, otherField: false },
        {
          key: 'days',
          label: 'Days',
          field: { kind: 'number', placeholder: 'e.g. 10' },
          showIf: (v) => v.for === 'Other number of days',
          validate: (v) => (Number(v) >= 1 && Number(v) <= 365 ? undefined : 'Enter a number from 1 to 365.'),
        },
      ]}
      values={{ for: '1 week', days: '' }}
      submitLabel="Snooze"
      after={safetyNote(task)}
      onSave={(v) => {
        const days = SNOOZE[v.for] ?? Number(v.days);
        const until = snoozeTask(fresh, task, days);
        onDone(`Snoozed to ${dayLabel(until, true)}.`);
      }}
      onCancel={onCancel}
    />
  );
}

const KIND_ORDER: LinkKind[] = ['Project', 'Service plan', 'Appliance', 'Document', 'Budget item'];
function LinkDialog({ task, fresh, onDone, onCancel }: { task: Task; fresh: boolean; onDone: (m: string) => void; onCancel: () => void }) {
  const linkables = useLinkables();
  const linked = new Set(task.links.map(linkKey));
  const open = Object.fromEntries(KIND_ORDER.map((k) => [k, linkables[k].filter((l) => !linked.has(linkKey(l)))])) as Record<LinkKind, typeof linkables.Project>;
  const kinds = KIND_ORDER.filter((k) => open[k].length);
  const fieldKey = (k: LinkKind) => `item-${k.replace(' ', '-')}`;
  return (
    <FormDialog
      title="Link To…"
      description="Link this task to a project, service plan, appliance, document or budget item. It shows on both."
      width="wide"
      fields={[
        { key: 'kind', label: 'What Kind', field: { kind: 'select', options: kinds } },
        ...kinds.map(
          (k): FormDialogField => ({
            key: fieldKey(k),
            label: k,
            field: { kind: 'select', options: open[k].map(linkLabel) },
            showIf: (v) => v.kind === k,
          }),
        ),
      ]}
      values={{ kind: kinds[0] ?? '' }}
      submitLabel="Link"
      onSave={(v) => {
        const k = v.kind as LinkKind;
        const link = open[k]?.find((l) => linkLabel(l) === v[fieldKey(k)]);
        if (link) {
          linkTask(fresh, task.id, link);
          onDone(`Linked to ${linkLabel(link)}.`);
        } else onCancel();
      }}
      onCancel={onCancel}
    />
  );
}
