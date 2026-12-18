import { Banner } from '../../../components/Banner/Banner';
import { Icon } from '../../../components/Icon/Icon';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { useExplainer } from '../../shells/Explainer';
import {
  addTask,
  dayLabel,
  iconForSystem,
  linkKey,
  linkLabel,
  linkTask,
  repeatLabel,
  setSchedule,
  setTaskOff,
  skipTask,
  snoozeTask,
  SYSTEM_NAMES,
  TODAY,
  addRepeat,
  useLinkables,
  type LinkKind,
  type Repeat,
  type RepeatUnit,
  type Task,
  type TaskType,
} from './_tasks';
import { TaskIcon } from './_task-icon';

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

const PRESETS: { label: string; every: number; unit: RepeatUnit }[] = [
  { label: 'Every week', every: 1, unit: 'week' },
  { label: 'Every 2 weeks', every: 2, unit: 'week' },
  { label: 'Every month', every: 1, unit: 'month' },
  { label: 'Every 3 months', every: 3, unit: 'month' },
  { label: 'Every 6 months', every: 6, unit: 'month' },
  { label: 'Every year', every: 1, unit: 'year' },
];
const REPEAT_OPTIONS = ['Once', ...PRESETS.map((p) => p.label), 'Custom'];
const UNITS: Record<string, RepeatUnit> = { Days: 'day', Weeks: 'week', Months: 'month', Years: 'year' };
const FROM_OPTIONS = ['When it’s done', 'A fixed schedule'];

/** The repeat fields; `fromHelp` is the Explainer mode line under Count the Next One From */
const repeatFields = (fromHelp?: string): FormDialogField[] => [
  { key: 'repeats', label: 'Repeats', field: { kind: 'select', options: REPEAT_OPTIONS } },
  {
    key: 'every',
    label: 'Every',
    field: { kind: 'number', placeholder: 'e.g. 10' },
    showIf: (v) => v.repeats === 'Custom',
    validate: (v) => (Number(v) >= 1 && Number(v) <= 365 ? undefined : 'Enter a number from 1 to 365.'),
  },
  { key: 'unit', label: 'Unit', field: { kind: 'select', options: Object.keys(UNITS) }, showIf: (v) => v.repeats === 'Custom' },
  { key: 'from', label: 'Count the Next One From', field: { kind: 'select', options: FROM_OPTIONS }, showIf: (v) => v.repeats !== 'Once', helper: fromHelp },
];
const repeatValues = (r: Repeat | null): Record<string, string> => {
  if (!r) return { repeats: 'Once', every: '', unit: 'Months', from: FROM_OPTIONS[0] };
  const preset = PRESETS.find((p) => p.every === r.every && p.unit === r.unit);
  const unit = Object.entries(UNITS).find(([, u]) => u === r.unit)![0];
  return { repeats: preset?.label ?? 'Custom', every: String(r.every), unit, from: r.from === 'done' ? FROM_OPTIONS[0] : FROM_OPTIONS[1] };
};
const readRepeat = (v: Record<string, string>): Repeat | null => {
  if (!v.repeats || v.repeats === 'Once') return null;
  const from = v.from === FROM_OPTIONS[1] ? 'fixed' : 'done';
  const preset = PRESETS.find((p) => p.label === v.repeats);
  if (preset) return { every: preset.every, unit: preset.unit, from };
  return { every: Number(v.every) || 1, unit: UNITS[v.unit] ?? 'month', from };
};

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

/* ---------- Add task (Tasks page) ---------- */

const TYPES: Record<string, TaskType> = { Task: 'Your task', Reminder: 'Reminder', 'Follow-up': 'Follow-up' };

export function AddTaskDialog({ fresh, onSaved, onCancel }: { fresh: boolean; onSaved: (id: string, title: string) => void; onCancel: () => void }) {
  const linkables = useLinkables();
  const projects = linkables.Project;
  const typeHelp = useExplainer('field-task-type');
  const dueHelp = useExplainer('field-due');
  const fromHelp = useExplainer('field-repeat-from');
  return (
    <FormDialog
      title="Add Task"
      submitLabel="Add Task"
      width="wide"
      fields={[
        { key: 'title', label: 'What Needs Doing', field: { kind: 'text', placeholder: 'e.g. Clean the range hood filter' } },
        { key: 'type', label: 'Type', field: { kind: 'select', options: Object.keys(TYPES) }, helper: typeHelp },
        {
          key: 'project',
          label: 'Project',
          field: { kind: 'select', options: projects.map(linkLabel) },
          showIf: (v) => v.type === 'Follow-up',
        },
        { key: 'system', label: 'Appliance or System', field: { kind: 'select', options: ['None', ...SYSTEM_NAMES(fresh)] }, optional: true, otherField: false },
        { key: 'due', label: 'Due Date', field: { kind: 'date' }, optional: true, helper: dueHelp },
        ...repeatFields(fromHelp),
        { key: 'notes', label: 'Notes', field: { kind: 'text', placeholder: 'Anything to remember' }, optional: true },
      ]}
      values={{ title: '', type: 'Task', project: '', system: '', due: '', ...repeatValues(null), notes: '' }}
      after={
        <>
          {projects.length === 0 && <p className="hc-small hc-muted">A follow-up needs a project: start one with New Project.</p>}
        </>
      }
      onSave={(v) => {
        const type = TYPES[v.type] ?? 'Your task';
        const project = type === 'Follow-up' ? projects.find((p) => linkLabel(p) === v.project) : undefined;
        const system = v.system && v.system !== 'None' ? v.system : '';
        const id = addTask(fresh, {
          title: v.title,
          type,
          source: 'Added by you',
          system,
          icon: system ? iconForSystem(system, fresh) : 'wrench',
          due: v.due || null,
          repeat: readRepeat(v),
          links: project ? [project] : [],
          notes: v.notes || undefined,
        });
        onSaved(id, v.title);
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
        fields={[{ key: 'due', label: 'Due Date', field: { kind: 'date' }, optional: true, helper: dueHelp }, ...repeatFields(fromHelp)]}
        values={{ due: task.due ?? '', ...repeatValues(task.repeat) }}
        onSave={(v) => {
          const repeat = readRepeat(v);
          setSchedule(fresh, task, v.due || null, repeat);
          onDone(`Schedule changed: ${v.due ? `due ${dayLabel(v.due, true)}` : 'no due date'}, ${repeatLabel(repeat).toLowerCase()}.`);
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
