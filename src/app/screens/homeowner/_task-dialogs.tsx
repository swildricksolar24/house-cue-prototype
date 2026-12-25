import { Fragment, useEffect } from 'react';
import { useFlow } from '../../prototype/flow';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { getPeople, usePeopleChanged } from '../../prototype/propertyPeople';
import { isLongTermRental, tenantsOf } from '../../prototype/rentals';
import { dayWords, filledNote, followUpDay, readLinks, SAFETY_WORDS, TEMPLATES, TitleHints, waitingFromProject, writeLinks } from './_task-smart';
import { readList } from './_task-kinds';
import { makeDetails } from './_form-details';
import { Banner } from '../../../components/Banner/Banner';
import { Icon } from '../../../components/Icon/Icon';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { useExplainer } from '../../shells/Explainer';
import {
  addSubtask,
  addTask,
  dayLabel,
  editTask,
  iconForSystem,
  linkKey,
  linkLabel,
  linkTask,
  money,
  unlinkTask,
  repeatLong,
  setSchedule,
  setTaskOff,
  shownDue,
  skipTask,
  snoozeTask,
  TODAY,
  addRepeat,
  repeatLabel,
  WEEKDAYS_SHORT,
  useLinkables,
  docFacts,
  REMINDER_ABOUT,
  addOwnChoice,
  ownChoices,
  WAITING_ON,
  FOLLOW_BY,
  FOLLOW_WHO,
  REMIND_BY,
  saveNewSteps,
  type FollowBy,
  type FollowWho,
  type ReminderAbout,
  type WaitingOn,
  type LinkKind,
  type TaskLink,
  type Task,
  type TaskAttachment,
  type TaskPriority,
  type TaskType,
} from './_tasks';
import { TaskIcon } from './_task-icon';
import { readRepeat, repeatValue, RepeatPicker } from './_repeat-picker';
import { AlertChips, ChoiceChips, DueChips, MultiChips, PriorityButtons, PriorityMark, readAlerts, TitleField, TypeButtons } from './_task-fields';
import { Input } from '../../../components/Input/Input';
import { NotesAndAttachments, readExtras } from './_task-attachments';
import { LINK_KINDS, LinkPicker, LinkRows } from './_task-link-picker';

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

/** Review change: Remind Me (several heads-ups before it's due, no None; a reminder's Alerts); shown once there's a due date */
const remindField = (reminder: boolean): FormDialogField => ({
  key: 'remind',
  label: reminder ? 'Alerts' : 'Remind Me',
  optional: true,
  field: { kind: 'custom', render: (value, onChange) => <AlertChips value={value} onChange={onChange} hasDate label={reminder ? 'Alerts' : 'Remind Me'} keepOne={!reminder} /> },
  showIf: (v) => !!v.due,
});
/** Review change: the due date as quick picks (Today, This Weekend, Next Week, Next Month, Someday, Pick a Date…); a
 *  reminder needs its day */
const dueField = (helper?: string, needed?: boolean): FormDialogField => ({
  key: 'due',
  label: 'Due',
  optional: !needed,
  missingText: 'Pick the day it’s for.',
  field: { kind: 'custom', render: (value, onChange, _v, error) => <DueChips value={value} onChange={onChange} helper={helper} needed={needed} error={error} /> },
});
/** Review change (design pass): what Add Task will add, by its buttons: "Task · Due Mon, Nov 23 · Every month · ● High priority · 2 attachments" */
function addTaskSummary(v: Record<string, string>) {
  const r = readRepeat(v.repeat);
  const x = readExtras(v.extras);
  const n = x.attachments.length;
  const p = (v.priority || 'Normal') as TaskPriority;
  const items = [
    v.type || 'Task',
    v.due ? `${v.type === 'Follow-up' ? 'Follow up' : 'Due'} ${WEEKDAYS_SHORT[new Date(`${v.due}T12:00`).getDay()]}, ${dayLabel(v.due)}` : v.type === 'Reminder' ? 'No date yet' : 'Someday',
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
/** A task's or follow-up's reminders (none without a due date) */
const readReminders = (v: Record<string, string>) => (v.due ? readAlerts(v.remind) : []);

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
 * then Type and Priority as small chips (always showing), then "Add details" as small chips (Repeats, Reminder,
 * Notes & Files; Reminder is always offered and asks for a due date when there's none). Appliances are linked with
 * Add Link like the rest; the first is the task's appliance. Review change: Links, with an Add Link button that drops down what it can link to (appliances, projects, service
 * plans, documents, budget items); pick several, each listed with × to remove it (was a Project detail).
 * Tapping one opens that field in place, above the chips, and the chip goes; a task being edited opens the ones it
 * already uses. Replaces What and When side by side with every field showing at once.
 */
// Review change: no Steps here: they're written and changed on the task's page (a common task picked brings its own)
type Detail = 'amount' | 'extras';
const details = makeDetails<Detail>([
  // Review change: Amount is a detail you add, on any type (a reminder's was always showing); a task's is what you
  // expect it to cost, and Mark Done asks what it really cost
  { key: 'amount', label: 'Amount', cleared: '' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
const { isOpen, Block: DetailBlock } = details;
/** A follow-up must have a project, so for one Links can't be left empty */
const projectNeeded = (v: Record<string, string>) => v.type === 'Follow-up';
/** "Water heater replacement" → "water heater replacement" (an acronym like "HVAC care" keeps its capitals) */
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
function TaskLinksField({ value, onChange, options, error, values, setValue }: { value: string; onChange: (v: string) => void; options: TaskLink[]; error?: string; values: Record<string, string>; setValue?: (k: string, v: string) => void }) {
  const keys = readLinks(value);
  const chosen = keys.map((k) => options.find((o) => linkKey(o) === k)).filter((l): l is TaskLink => !!l);
  const set = (next: string[]) => {
    onChange(writeLinks(next));
    if (!setValue) return;
    const added = next.filter((k) => !keys.includes(k)).map((k) => options.find((o) => linkKey(o) === k)).filter((l): l is TaskLink => !!l);
    // Review change: a reminder with no date yet takes it from the document or budget item linked (when it ends)
    if (values.type === 'Reminder' && !values.due) {
      const ends = added.map((l) => docFacts(l)?.ends).find((d) => d && d >= TODAY);
      if (ends) (setValue('due', ends), setValue('dueFrom', added.find((l) => docFacts(l)?.ends === ends)!.title));
    }
    // Review change: a follow-up's project fills in what you're waiting on (from its stage), a name and a day to check
    // back (3 days on), where they're still empty
    const project = values.type === 'Follow-up' ? added.find((l) => l.kind === 'Quote' || l.kind === 'Project') : undefined;
    if (project) {
      const what: string[] = [];
      const w = waitingFromProject(project);
      if (w && !values.waitingOn) (setValue('waitingOn', w), what.push(`Waiting On ${w}`));
      if (!values.title?.trim()) (setValue('title', `Follow up on the ${lowerFirst(project.title)}`), what.push('the name'));
      if (!values.due) (setValue('due', followUpDay()), what.push(`Follow Up On ${dayWords(followUpDay())}`));
      setValue('filled', what.length ? JSON.stringify({ ref: project.ref ?? project.title, what }) : '');
    }
  };
  const filled = filledNote(values);
  return (
    <div className="hc-task-links">
      <LinkPicker
        inline
        title={<span className="hc-input__label">Links{chosen.length > 0 && ` (${chosen.length})`}</span>}
        options={options}
        chosen={keys}
        onToggle={(l, on) => set(on ? [...keys, linkKey(l)] : keys.filter((k) => k !== linkKey(l)))}
      />
      <LinkRows links={chosen} onRemove={(l) => set(keys.filter((k) => k !== linkKey(l)))} />
      {filled && chosen.some((l) => l.kind === 'Quote' || l.kind === 'Project') && (
        <p className="hc-small hc-task-filled">
          <Icon name="sparkle" size={16} />
          {filled}
        </p>
      )}
      {error && (
        <p className="hc-small hc-task-links__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
/** The details a task already uses start open */
function openDetails(v: Record<string, string>): string {
  const x = readExtras(v.extras);
  return details.used({
    amount: !!v.amount,
    extras: !!x.notes.trim() || x.attachments.length > 0,
  });
}
function DetailChips({ onChange, values }: { value: string; onChange: (v: string) => void; values: Record<string, string> }) {
  return <details.Chips values={values} onChange={onChange} />;
}

/**
 * Review change (cards): the form in cards, one under another, each titled with a line on what it's for; a card with
 * nothing to fill in for this type is left out
 */
const TASK_SECTIONS = [
  { id: 'what', title: 'What', hint: 'Name it and say what kind it is. We’ll suggest the rest as you type.' },
  { id: 'who', title: 'Who and Where', hint: (v: Record<string, string>) => (v.type === 'Task' ? 'Which property it’s for, and who does it.' : 'Which property it’s for.') },
  {
    id: 'links',
    title: 'Linked To',
    required: projectNeeded,
    hint: (v: Record<string, string>) =>
      v.type === 'Follow-up'
        ? 'The quote or project you’re following up on. Linking it fills in the rest.'
        : v.type === 'Reminder'
          ? 'A policy, warranty or rebate. Its end date becomes the reminder’s day.'
          : 'An appliance, quote, project, plan or document. It shows on both.',
  },
  { id: 'follow', title: 'The Follow-up', hint: 'What you need from the pro, and how to get it.' },
  { id: 'reminder', title: 'The Reminder', hint: 'What it’s about.' },
  { id: 'when', title: 'When', hint: (v: Record<string, string>) => (v.type === 'Reminder' ? 'The day it’s for, and when and how you hear about it.' : 'When it’s due, how you’re reminded, and if it repeats.') },
  { id: 'more', title: 'More', hint: 'Optional: an amount, notes and files.' },
];
/** Review change (subtasks): the same cards for a subtask; it has no repeat of its own */
const SUBTASK_SECTIONS = TASK_SECTIONS.map((s) => (s.id === 'when' ? { ...s, hint: 'When it’s due and how you’re reminded. If the main task repeats, this comes back with it.' } : s));
/** Fields that only carry a value for the others (drawn by another field, or never) */
const carrier = (key: string): FormDialogField => ({ key, label: key, optional: true, field: { kind: 'custom', render: () => null } });
const WHO_HELP = (who: string, tenants: string[]) =>
  who === 'Me' || !who
    ? undefined
    : who === 'A Pro'
      ? 'When it’s due, Hire a Pro on its page asks pros for quotes.'
      : tenants.includes(who)
        ? `${who} sees it in the tenant app and marks it done. You see when it is.`
        : `${who} sees it on their Tasks and gets its reminders.`;

type FormHomes = { homes: { id: string; name: string }[]; peopleFor: (homeId: string) => { people: string[]; tenants: string[] } };
function taskFields({ fresh = false, subtask = false, linkOptions, typeHelp, priorityHelp, dueHelp, fromHelp, homes, peopleFor, except, onOpenTask }: { fresh?: boolean; subtask?: boolean; upkeep?: boolean; linkOptions: TaskLink[]; typeHelp: boolean; priorityHelp?: string; dueHelp?: string; fromHelp?: string; except?: string; onOpenTask?: (t: Task) => void } & FormHomes): FormDialogField[] {
  const open = (k: Detail) => (v: Record<string, string>) => isOpen(v, k);
  return [
    {
      key: 'title',
      label: 'What Needs Doing',
      section: 'what',
      field: {
        kind: 'custom',
        render: (value, onChange, v, error, set) => (
          <>
            <TitleField
              value={value}
              error={error}
              onChange={(x) => {
                onChange(x);
                // Review change: safety words make it High until you pick a priority yourself
                if (v.priorityPicked) return;
                const safe = SAFETY_WORDS.test(x);
                if (safe && v.priority !== 'High') (set?.('priority', 'High'), set?.('safetyAuto', '1'));
                else if (!safe && v.safetyAuto) (set?.('priority', 'Normal'), set?.('safetyAuto', ''));
              }}
            />
            <TitleHints values={v} set={set} linkOptions={linkOptions} except={except} onOpenTask={onOpenTask} />
          </>
        ),
      },
    },
    // Review change (easier form): Type and Priority side by side (stacked when they don't fit); Priority is saved by its
    // own field, drawn here. Changing the type clears a follow-up's Links error
    {
      key: 'type',
      label: 'Type',
      section: 'what',
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <div className="hc-task-pair">
            <TypeButtons value={value} onChange={(x) => (onChange(x), set?.('links', v.links ?? ''), set?.('filled', ''))} explain={typeHelp} chips />
            <PriorityButtons value={v.priority ?? 'Normal'} onChange={(p) => (set?.('priority', p), set?.('priorityPicked', '1'), set?.('safetyAuto', ''))} help={priorityHelp} chips />
            {v.safetyAuto && v.priority === 'High' && (
              <p className="hc-small hc-task-filled hc-task-pair__note">
                <Icon name="sparkle" size={16} />
                High, as it keeps your home safe. Pick another if you like.
              </p>
            )}
          </div>
        ),
      },
    },
    carrier('priority'),
    carrier('priorityPicked'),
    carrier('safetyAuto'),
    carrier('template'),
    carrier('filled'),
    carrier('dueFrom'),
    // A common task's steps (Use It), saved with the task; there's no Steps field
    carrier('steps'),
    // Review change: which property it's for (only with more than one), and who does it (a task)
    {
      key: 'property',
      label: 'Property',
      section: 'who',
      optional: true,
      showIf: () => homes.length > 1,
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <ChoiceChips
            label="Property"
            options={homes.map((h) => h.name)}
            value={homes.find((h) => h.id === value)?.name ?? ''}
            onChange={(name) => {
              const id = homes.find((h) => h.name === name)?.id ?? value;
              onChange(id);
              // Someone at the old property doesn't come along
              const { people, tenants } = peopleFor(id);
              if (v.who && v.who !== 'Me' && v.who !== 'A Pro' && ![...people, ...tenants].includes(v.who)) set?.('who', 'Me');
            }}
            other={false}
            keep
          />
        ),
      },
    },
    {
      key: 'who',
      label: 'Who Does It',
      section: 'who',
      optional: true,
      showIf: (v) => v.type === 'Task',
      field: {
        kind: 'custom',
        render: (value, onChange, v) => {
          const { people, tenants } = peopleFor(v.property);
          return <ChoiceChips label="Who Does It" options={['Me', ...people, ...tenants, 'A Pro']} value={value || 'Me'} onChange={onChange} other={false} keep helper={WHO_HELP(value, tenants)} />;
        },
      },
    },
    // Review change (easier form): Links next, what it's for: a follow-up's project (which fills in the rest), a
    // reminder's policy (which fills in its date), a task's appliance (which suggests its common tasks)
    {
      key: 'links',
      label: 'Links',
      section: 'links',
      optional: (v) => !projectNeeded(v),
      missingText: 'A follow-up needs its quote or project. Link one.',
      field: { kind: 'custom', render: (value, onChange, v, error, set) => <TaskLinksField value={value} onChange={onChange} options={linkOptions} error={error} values={v} setValue={set} /> },
    },
    // Review change: a follow-up says what it's waiting for from the pro, how to reach them and who does it
    {
      key: 'waitingOn',
      label: 'Waiting On',
      section: 'follow',
      optional: true,
      showIf: (v) => v.type === 'Follow-up',
      field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="Waiting On" options={[...WAITING_ON, ...ownChoices(fresh).waitingOn]} value={value} onChange={onChange} helper="What you need from the pro. Getting it is what makes this done." /> },
    },
    {
      key: 'waitingOther',
      label: 'What you’re waiting on',
      section: 'follow',
      showIf: (v) => v.type === 'Follow-up' && v.waitingOn === 'Other',
      missingText: 'Say what you’re waiting on.',
      field: { kind: 'custom', render: (value, onChange, _v, error) => <Input label="What you’re waiting on" required placeholder="Like Permit number" value={value} error={error} onValueChange={onChange} autoFocus /> },
    },
    {
      key: 'followBy',
      label: 'Follow Up By',
      section: 'follow',
      showIf: (v) => v.type === 'Follow-up',
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <div className="hc-task-pair">
            <ChoiceChips label="Follow Up By" options={FOLLOW_BY} value={value} onChange={onChange} other={false} keep />
            <ChoiceChips label="Who Follows Up" options={FOLLOW_WHO} value={v.followWho || 'Me'} onChange={(w) => set?.('followWho', w)} other={false} keep />
            <p className="hc-small hc-muted hc-task-pair__note">
              {v.followWho === 'The Agent' ? `The Agent ${AGENT_VERB[(value || 'Portal message') as FollowBy]} the pro for you when it’s due, and tells you what they say.` : 'You get a reminder, with the message written for you.'}
            </p>
          </div>
        ),
      },
    },
    { ...carrier('followWho'), showIf: (v) => v.type === 'Follow-up' },
    // Review change: a reminder says what it's about
    {
      key: 'about',
      label: 'About',
      section: 'reminder',
      optional: true,
      showIf: (v) => v.type === 'Reminder',
      field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="About" options={[...REMINDER_ABOUT, ...ownChoices(fresh).about]} value={value} onChange={onChange} /> },
    },
    {
      key: 'aboutOther',
      label: 'What it’s about',
      section: 'reminder',
      showIf: (v) => v.type === 'Reminder' && v.about === 'Other',
      missingText: 'Say what it’s about.',
      field: { kind: 'custom', render: (value, onChange, _v, error) => <Input label="What it’s about" required placeholder="Like Registration" value={value} error={error} onValueChange={onChange} autoFocus /> },
    },
    {
      key: 'due',
      label: 'Due',
      section: 'when',
      // Review change: a reminder needs its day (no Someday)
      optional: (v) => v.type !== 'Reminder',
      missingText: 'Pick the day it’s for.',
      field: {
        kind: 'custom',
        render: (value, onChange, v, error, set) => (
          <DueChips
            value={value}
            onChange={(d) => (onChange(d), set?.('dueFrom', ''))}
            helper={v.dueFrom && value ? `From the ${v.dueFrom}: the day it ends.` : dueHelp}
            short
            label={v.type === 'Follow-up' ? 'Follow Up On' : 'Due'}
            needed={v.type === 'Reminder'}
            error={error}
          />
        ),
      },
    },
    // Review change (easier form): the reminders come right under the date: a reminder's Alerts, a task's or follow-up's
    // Remind Me (it shows once there's a date); then how you hear (in the app, by text, by email)
    {
      key: 'alerts',
      label: 'Alerts',
      section: 'when',
      optional: true,
      showIf: (v) => v.type === 'Reminder',
      field: { kind: 'custom', render: (value, onChange, v) => <AlertChips value={value} onChange={onChange} hasDate={!!v.due} /> },
    },
    {
      key: 'remind',
      label: 'Remind Me',
      section: 'when',
      optional: true,
      showIf: (v) => !!v.due && v.type !== 'Reminder',
      field: { kind: 'custom', render: (value, onChange) => <AlertChips value={value} onChange={onChange} hasDate label="Remind Me" keepOne /> },
    },
    {
      key: 'remindBy',
      label: 'Remind Me By',
      section: 'when',
      optional: true,
      showIf: (v) => v.type === 'Reminder' || !!v.due,
      field: { kind: 'custom', render: (value, onChange, v) => <MultiChips label={v.type === 'Reminder' ? 'Alert Me By' : 'Remind Me By'} options={REMIND_BY} value={value} onChange={onChange} keepOne /> },
    },
    // Review change (cards): Repeats is in When, with its switch (was an Add Details chip)
    // Review change (subtasks): not on a subtask, which comes back with its parent
    { ...repeatField(fromHelp), section: 'when', showIf: () => !subtask },
    {
      key: 'amount',
      label: 'Amount',
      section: 'more',
      optional: true,
      showIf: open('amount'),
      validate: (v) => (readAmount(v) == null ? 'Enter an amount, like 1840 or 95.50.' : undefined),
      field: {
        kind: 'custom',
        render: (value, onChange, values, error, set) => (
          <DetailBlock k="amount" values={values} set={set}>
            <Input
              label="Amount"
              placeholder="$0"
              inputMode="decimal"
              value={value}
              error={error}
              onValueChange={onChange}
              helper={
                values.type === 'Reminder'
                  ? 'What it costs, like a premium or a bill. It shows in Budget.'
                  : values.type === 'Follow-up'
                    ? 'What it costs, like the quote.'
                    : 'What you expect it to cost. When you mark it done, you’re asked what it really cost.'
              }
            />
          </DetailBlock>
        ),
      },
    },
    {
      key: 'extras',
      label: 'Notes and Attachments',
      section: 'more',
      optional: true,
      showIf: open('extras'),
      field: { kind: 'custom', render: (value, onChange, values, _e, set) => <DetailBlock k="extras" label="Notes & Files" values={values} set={set}><NotesAndAttachments value={value} onChange={onChange} /></DetailBlock> },
    },
    { key: 'more', label: 'Add Details', section: 'more', optional: true, field: { kind: 'custom', render: (value, onChange, values) => <DetailChips value={value} onChange={onChange} values={values} /> } },
  ];
}

/** Review change: the properties for the form (by name), and the people at one: who it's shared with (accepted), and a
 *  long-term rental's tenants */
function useFormHomes(fresh: boolean): FormHomes & { current: string } {
  const { activeHomes, home } = useCurrentHome();
  usePeopleChanged();
  return {
    current: home.id,
    homes: activeHomes.map((h) => ({ id: h.id, name: propertyName(fresh, h) })),
    peopleFor: (id) => ({
      people: getPeople(fresh, id)
        .filter((p) => !p.invited)
        .map((p) => `${p.name} ${p.lastName}`),
      tenants: isLongTermRental(fresh, id) ? tenantsOf(fresh, id).filter((t) => !t.invited).map((t) => t.name) : [],
    }),
  };
}
/** How you're reminded (none without a date, unless it's a reminder) */
const readRemindBy = (v: Record<string, string>) => (v.type === 'Reminder' || v.due ? (v.remindBy || 'In the App').split(',').filter(Boolean) : undefined);

/* ---------- Add task (Tasks page) ---------- */

/** What a task can be linked to from Links (its appliance has its own field) */
const linkChoices = (all: Record<LinkKind, TaskLink[]>, already: TaskLink[] = []) => {
  const list = LINK_KINDS.flatMap((k) => all[k]);
  return [...already.filter((l) => !list.some((x) => linkKey(x) === linkKey(l))), ...list];
};

const TYPES: Record<string, TaskType> = { Task: 'Your task', Reminder: 'Reminder', 'Follow-up': 'Follow-up' };
/** "$1,840" / "95.50" → 1840 / 95.5; '' → undefined; anything else → null */
function readAmount(v: string): number | undefined | null {
  const s = v.replace(/[$,\s]/g, '');
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
/** Review change: a follow-up's and a reminder's own facts, as saved */
/** Other's own word, Capitalised, kept as a choice for next time */
const ownWord = (fresh: boolean, k: 'about' | 'waitingOn', picked: string | undefined, typed: string | undefined) => {
  if (picked !== 'Other') return picked || undefined;
  const w = (typed ?? '').trim();
  if (!w) return undefined;
  const word = w.charAt(0).toUpperCase() + w.slice(1);
  addOwnChoice(fresh, k, word);
  return word;
};
const typeFacts = (type: TaskType, v: Record<string, string>, fresh: boolean) => ({
  ...(type === 'Follow-up'
    ? {
        waitingOn: ownWord(fresh, 'waitingOn', v.waitingOn, v.waitingOther) as WaitingOn | undefined,
        followBy: (v.followBy || 'Portal message') as FollowBy,
        followWho: (v.followWho || 'Me') as FollowWho,
      }
    : {}),
  ...(type === 'Reminder' ? { about: ownWord(fresh, 'about', v.about, v.aboutOther) as ReminderAbout | undefined } : {}),
  // Reminders before it's due: a reminder's Alerts, or a task's Remind Me; the amount, on any type
  alerts: type === 'Reminder' ? readAlerts(v.alerts) : readReminders(v),
  amount: readAmount(v.amount ?? '') ?? null,
});
/** "texts", "calls", "emails", "messages" */
export const AGENT_VERB: Record<FollowBy, string> = { Text: 'texts', Call: 'calls', Email: 'emails', 'Portal message': 'messages' };

/** Review change: `system` starts Appliance or System on that appliance (Add Task on an appliance's Upcoming tab).
 *  Review change (subtasks): `parent` makes it Add Subtask, the same form, starting with the parent's appliance, property,
 *  priority and date. `project` makes it Convert to Task (_convert-project.tsx), filled in from the project and linked to it */
export type FromProject = { title: string; due: string; priority: TaskPriority; notes: string; attachments: TaskAttachment[]; link: TaskLink; /** What happens to the pro's visit */ note: string };
export function AddTaskDialog({ fresh, system, parent, project, onSaved, onCancel }: { fresh: boolean; system?: string; parent?: Task; project?: FromProject; onSaved: (id: string, title: string) => void; onCancel: () => void }) {
  const forSystem = system ?? parent?.system;
  const linkables = useLinkables(parent?.id);
  const linkOptions = linkChoices(linkables, project && [project.link]);
  const typeHelp = useExplainer('field-task-type');
  const priorityHelp = useExplainer('field-task-priority');
  const dueHelp = useExplainer('field-due');
  const fromHelp = useExplainer('field-repeat-from');
  const flow = useFlow();
  const { current: home, ...formHomes } = useFormHomes(fresh);
  // Review change (simpler Add Task): the name and when, then details as you need them (taskFields); on an appliance's
  // Upcoming tab that appliance starts in Links
  const forLink = forSystem ? linkOptions.find((l) => l.kind === 'Appliance' && l.title.toLowerCase() === forSystem.toLowerCase()) : undefined;
  const linked = [forLink, project?.link].filter((l): l is TaskLink => !!l);
  const start = { title: project?.title ?? '', type: 'Task', links: linked.length ? writeLinks(linked.map(linkKey)) : '', due: (parent && shownDue(parent)) || project?.due || '', remind: '1d', remindBy: 'In the App', priority: parent?.priority ?? project?.priority ?? 'Normal', priorityPicked: project ? '1' : '', extras: project ? JSON.stringify({ notes: project.notes, attachments: project.attachments }) : '', repeat: repeatValue(null), waitingOn: '', waitingOther: '', followBy: 'Portal message', followWho: 'Me', about: '', aboutOther: '', alerts: '1w,0d', amount: '', dueFrom: '', property: parent?.property ?? home, who: 'Me', steps: '' };
  return (
    <FormDialog
      title={parent ? 'Add Subtask' : project ? 'Convert to Task' : 'Add Task'}
      description={parent ? `For ${parent.ref} · ${parent.title}` : project && `For doing “${project.title}” yourself. ${project.note}`.trim()}
      submitLabel={parent ? 'Add Subtask' : project ? 'Convert to Task' : 'Add Task'}
      width="wide"
      sections={parent ? SUBTASK_SECTIONS : TASK_SECTIONS}
      sectionsLayout="cards"
      fields={taskFields({ fresh, subtask: !!parent, upkeep: false, linkOptions, typeHelp: !!typeHelp, priorityHelp, dueHelp, fromHelp, ...formHomes, onOpenTask: (t) => flow.go('C12', `?task=${t.id}`) })}
      values={{ ...start, more: openDetails(start) }}
      summary={(v) => addTaskSummary(parent ? { ...v, repeat: '' } : v)}
      onSave={(v) => {
        const type = TYPES[v.type] ?? 'Your task';
        // The task's appliance: the first appliance linked (on an appliance's tab, that one if it isn't an item)
        const firstApp = readLinks(v.links).map((k) => linkOptions.find((l) => linkKey(l) === k)).find((l) => l?.kind === 'Appliance');
        const system = firstApp?.title ?? (forSystem && !forLink ? forSystem : '');
        const template = TEMPLATES.find((tp) => tp.title === v.title);
        const made: Parameters<typeof addTask>[1] = {
          title: v.title,
          type,
          source: project ? 'From a project' : 'Added by you',
          system,
          icon: system ? iconForSystem(system, fresh) : 'wrench',
          due: v.due || null,
          repeat: parent ? null : readRepeat(v.repeat),
          links: readLinks(v.links).map((k) => linkOptions.find((l) => linkKey(l) === k)).filter((l): l is TaskLink => !!l),
          notes: readExtras(v.extras).notes.trim() || undefined,
          ...((f) => ({ ...f, amount: (f as { amount?: number | null }).amount ?? undefined }))(typeFacts(type, v, fresh)),
          property: v.property || home,
          assignee: type === 'Your task' ? v.who || 'Me' : undefined,
          remindBy: readRemindBy(v),
          safety: SAFETY_WORDS.test(v.title) || !!template?.safety,
          priority: (v.priority || 'Normal') as TaskPriority,
          attachments: readExtras(v.extras).attachments,
        };
        const id = parent ? addSubtask(fresh, parent, made) : addTask(fresh, made);
        if (v.steps) saveNewSteps(fresh, id, readList(v.steps));
        onSaved(id, v.title);
      }}
      onCancel={onCancel}
    />
  );
}

/* ---------- Edit task (task page) ---------- */

const TYPE_LABEL: Record<TaskType, string> = { 'Your task': 'Task', Reminder: 'Reminder', 'Follow-up': 'Follow-up', Upkeep: 'Task' };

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
  repeat: ['.hc-repeat input', '.hc-repeat select', '.hc-repeat button'],
  remind: ['[role="group"][aria-label="Remind Me"] [aria-pressed="true"]', '[role="group"][aria-label="Remind Me"] button', '[role="radiogroup"][aria-label="Due"] button', '[role="group"][aria-label="Alerts"] [aria-pressed="true"]', '[role="group"][aria-label="Alerts"] button'],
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
  const flow = useFlow();
  const { current: home, ...formHomes } = useFormHomes(fresh);
  const upkeep = task.type === 'Upkeep';
  // A plan task left as Task stays Upkeep (it shows as Task)
  const savedType = (v: Record<string, string>): TaskType => (upkeep && v.type === 'Task' ? 'Upkeep' : (TYPES[v.type] ?? task.type));
  // Review change: the task's appliance is in Links with the rest (no Appliance or System detail); the first appliance
  // linked is the task's appliance. A system that isn't an item (no link for it) stays unless an appliance is linked
  const own = task.system ? task.links.find((l) => l.kind === 'Appliance' && l.title.toLowerCase() === task.system.toLowerCase()) : undefined;
  const linked = own ? [own, ...task.links.filter((l) => l !== own)] : task.links;
  const linkOptions = linkChoices(useLinkables(task.id), linked);
  // Review change (simpler Add Task): the same form, with the details this task uses already open
  const current = {
    title: task.title,
    type: TYPE_LABEL[task.type],
    extras: JSON.stringify({ notes: task.notes ?? '', attachments: task.attachments }),
    due: task.due ?? '',
    // A reminder's Alerts and a task's Remind Me are the same list (alerts); the other type's starts at its default
    remind: task.type === 'Reminder' ? '1d' : (task.alerts ?? []).join(','),
    remindBy: (task.remindBy ?? ['In the App']).join(','),
    priority: task.priority,
    // A priority already set is yours: safety words don't change it
    priorityPicked: '1',
    repeat: repeatValue(task.repeat),
    links: writeLinks(linked.map(linkKey)),
    waitingOn: task.waitingOn ?? '',
    about: task.about ?? '',
    alerts: task.type === 'Reminder' ? (task.alerts ?? ['1w', '0d']).join(',') : '1w,0d',
    followBy: task.followBy ?? 'Portal message',
    followWho: task.followWho ?? 'Me',
    waitingOther: '',
    aboutOther: '',
    amount: task.amount != null ? String(task.amount) : '',
    dueFrom: '',
    template: task.title,
    property: task.property ?? home,
    who: task.assignee ?? 'Me',
  };
  return (
    <FormDialog
      title="Edit Task"
      submitLabel="Save Changes"
      width="wide"
      sections={task.parent ? SUBTASK_SECTIONS : TASK_SECTIONS}
      sectionsLayout="cards"
      fields={taskFields({ fresh, subtask: !!task.parent, upkeep, linkOptions, typeHelp: !!typeHelp, priorityHelp, dueHelp, fromHelp, ...formHomes, except: task.id, onOpenTask: (t) => flow.go('C12', `?task=${t.id}`) })}
      values={{ ...current, more: openDetails(current) }}
      summary={addTaskSummary}
      onSave={(v) => {
        const x = readExtras(v.extras);
        const firstApp = readLinks(v.links).map((k) => linkOptions.find((l) => linkKey(l) === k)).find((l) => l?.kind === 'Appliance');
        const system = firstApp?.title ?? (own ? '' : task.system);
        const type = savedType(v);
        editTask(fresh, task, {
          title: v.title.trim() || task.title,
          type,
          system,
          icon: system === task.system ? task.icon : system ? iconForSystem(system, fresh) : 'wrench',
          notes: x.notes,
          attachments: x.attachments,
          due: v.due || null,
          repeat: task.parent ? task.repeat : readRepeat(v.repeat),
          ...typeFacts(type, v, fresh),
          property: task.property || (v.property && v.property !== current.property) ? v.property : undefined,
          assignee: type === 'Your task' || type === 'Upkeep' ? v.who || 'Me' : undefined,
          remindBy: readRemindBy(v),
          priority: (v.priority || task.priority) as TaskPriority,
        });
        // Links: the ones taken away are unlinked, the new ones linked (each logged in History)
        const keys = readLinks(v.links);
        for (const l of linked) if (!keys.includes(linkKey(l))) unlinkTask(fresh, task.id, l, task.title);
        for (const k of keys) {
          const l = linkOptions.find((x) => linkKey(x) === k);
          if (l && !linked.some((x) => linkKey(x) === k)) linkTask(fresh, task.id, l, task.title);
        }
        onDone('Saved your changes.');
      }}
      onCancel={onCancel}
    />
  );
}

/* ---------- a task's pop-ups (task page) ---------- */

/** Marking it done asks what it cost first: a task you expected to cost something */
export const asksCost = (t: Task) => t.amount != null && t.type !== 'Reminder' && t.type !== 'Follow-up';
export function CostDialog({ task, onSave, onCancel }: { task: Task; onSave: (cost?: number) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title="What Did It Cost?"
      description={`You expected ${money(task.amount ?? 0)}. What it really cost goes in History, so you know next time.`}
      values={{ cost: String(task.amount ?? '') }}
      submitLabel="Mark Done"
      fields={[
        {
          key: 'cost',
          label: 'What It Cost',
          optional: true,
          validate: (v) => (Number.isFinite(Number(v.replace(/[$,\s]/g, ''))) && Number(v.replace(/[$,\s]/g, '')) >= 0 ? undefined : 'Enter an amount, like 140 or 95.50.'),
          field: { kind: 'custom', render: (value, onChange, _v, error) => <Input label="What It Cost" placeholder="$0" inputMode="decimal" value={value} error={error} onValueChange={onChange} helper="Leave it empty if you’re not sure." /> },
        },
      ]}
      onSave={(v) => {
        const s = (v.cost ?? '').replace(/[$,\s]/g, '');
        onSave(s ? Number(s) : undefined);
      }}
      onCancel={onCancel}
    />
  );
}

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
        fields={[dueField(dueHelp, task.type === 'Reminder'), remindField(task.type === 'Reminder'), ...(task.parent ? [] : [repeatField(fromHelp)])]}
        values={{ due: task.due ?? '', remind: (task.alerts ?? []).join(','), repeat: repeatValue(task.repeat) }}
        onSave={(v) => {
          const repeat = task.parent ? task.repeat : readRepeat(v.repeat);
          setSchedule(fresh, task, v.due || null, repeat, readReminders(v));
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

const KIND_ORDER: LinkKind[] = ['Quote', 'Project', 'Service plan', 'Appliance', 'Document', 'Budget item', 'Task'];
function LinkDialog({ task, fresh, onDone, onCancel }: { task: Task; fresh: boolean; onDone: (m: string) => void; onCancel: () => void }) {
  const linkables = useLinkables(task.id);
  const linked = new Set(task.links.map(linkKey));
  const open = Object.fromEntries(KIND_ORDER.map((k) => [k, linkables[k].filter((l) => !linked.has(linkKey(l)))])) as Record<LinkKind, typeof linkables.Project>;
  const kinds = KIND_ORDER.filter((k) => open[k].length);
  const fieldKey = (k: LinkKind) => `item-${k.replace(' ', '-')}`;
  return (
    <FormDialog
      title="Link To…"
      description="Link this task to a quote, project, service plan, appliance, document or budget item. It shows on both."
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
          linkTask(fresh, task.id, link, task.title);
          onDone(`Linked to ${linkLabel(link)}.`);
        } else onCancel();
      }}
      onCancel={onCancel}
    />
  );
}
