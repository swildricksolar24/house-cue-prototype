import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FormDialog } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Radio } from '../../../components/Radio/Radio';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { ConversationsList } from '../../messages/ConversationsList';
import { convosForTask, useMessagesChanged } from '../../messages/store';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { newHomeowner, shortName, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { homeTab, itemPath, roomPath } from './_home-links';
import { homeItemsFor } from './_items';
import { loadRooms } from './_rooms';
import { findPlanTask } from './_saved-tasks';
import { taskOrigin } from './_finding-pros';
import { usePropertyMenu } from './_property-menu';
import {
  addDays,
  daysBetween,
  TODAY,
  countedLabel,
  dayLabel,
  HISTORY_DONE,
  linkKey,
  linkLabel,
  linkTask,
  repeatLabel,
  setAttachments,
  setNotes,
  unlinkTask,
  useLinkables,
  useStepFiles,
  useStepsDone,
  useTask,
  useTasks,
  completeTask,
  deleteSubtask,
  reopenTask,
  shownDue,
  type HistoryWhat,
  type Task as TaskT,
  type TaskAttachment,
  typeLabel,
  alertsLabel,
  money,
  setTaskSteps,
  taskSteps,
} from './_tasks';
import { agoText, alertsSub, CallProDialog, DayDialog, downloadEvent, FactsList, factsOf, FOLLOW_PAST, FOLLOW_WORD, followByLabel, LatestReply, MessageProDialog, msgDay, StepsDialog, useFollowUp, waitingWord } from './_task-kinds';
import { openConvoDock } from '../../messages/dockStore';
import { getOwnerJobs } from '../../prototype/ownerJobs';
import { ownerJobHref } from './_owner-jobs';
import { AddProjectDialog, type FromTask } from './_add-project-dialog';
import { PriorityMark, TYPES as TYPE_CHOICES } from './_task-fields';
import { AttachmentsEditor, fromFile } from './_task-attachments';
import { NotesPopup, RecordNotes } from './_record-notes';
import { useGuides } from './_task-guides';
import { LINK_KINDS, LinkPicker, LinkRows } from './_task-link-picker';
import { AddTaskDialog, type EditFocus, EditTaskDialog, TaskDialog, type TaskDialogKind } from './_task-dialogs';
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

/** Copies the part's name; false when the browser doesn't allow it */
async function copyPart(name: string) {
  try {
    await navigator.clipboard.writeText(name);
    return true;
  } catch {
    return false;
  }
}

/* ---------- Task detail ---------- */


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
  'Messaged the pro': 'chat',
  'Steps changed': 'checklist',
  'Subtask added': 'plus',
  'Subtask deleted': 'delete',
  Reopened: 'schedule',
};

/** Review change (subtasks): `blocked`: why it can't be used yet; it's grayed out with that as a note ("2 subtasks pending") */
type ActionRow = { label: string; icon: IconName; onClick: () => void; danger?: boolean; blocked?: string };
type MainAction = { label: string; onClick: () => void; blocked?: string };

/** Review change (task page): Actions, every one in sight (was a More menu): Mark done first, then the rest, Turn off last */
function ActionsCard({ main, rows, className, onBlocked }: { main?: MainAction; rows: ActionRow[]; className: string; onBlocked: () => void }) {
  return (
    <Card className={className} padding="large" gap={3} aria-labelledby="hc-c12-actions-title">
      <ExplainedTitle k="task-actions">
        <h2 id="hc-c12-actions-title" className="hc-large-bold">
          Actions
        </h2>
      </ExplainedTitle>
      {main && (
        <div className="hc-c12-actions__main">
          <Button fullWidth disabled={!!main.blocked} onClick={main.onClick}>
            {main.label}
          </Button>
          {main.blocked && (
            <Button variant="link" size="small" onClick={onBlocked}>
              {main.blocked}
            </Button>
          )}
        </div>
      )}
      <ul className="hc-c12-actions">
        {rows.map((r) => (
          <li key={r.label}>
            <button type="button" className={['hc-c12-actions__row hc-focus-ring', r.danger && 'hc-c12-actions__row--danger'].filter(Boolean).join(' ')} disabled={!!r.blocked} onClick={r.onClick}>
              <Icon name={r.icon} size={20} />
              <span className="hc-medium">{r.label}</span>
              {r.blocked && <span className="hc-small hc-c12-actions__note">{r.blocked}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Review change (task page): Order Part: the part this task needs and its price; buy it from the partner, or copy its name */
function OrderPartDialog({ part, onBuy, onCancel }: { part: { name: string; price: string }; onBuy: () => void; onCancel: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <FormDialog
      title="Order Part"
      fields={[]}
      values={{}}
      submitLabel="Buy from Partner ↗"
      onSave={onBuy}
      onCancel={onCancel}
    >
      <div className="hc-c12-part">
        <div className="hc-c12-part__head">
          <p className="hc-medium-semibold">{part.name}</p>
          <Button variant="tertiary" size="small" onClick={() => void copyPart(part.name).then(setCopied)}>
            {copied ? 'Copied' : 'Copy Part Name'}
          </Button>
        </div>
        <p className="hc-medium">{part.price.charAt(0).toUpperCase() + part.price.slice(1)}</p>
        <p className="hc-small hc-muted">Sold by our parts partner. HouseCue may earn a commission.</p>
      </div>
    </FormDialog>
  );
}

/**
 * Review change: a task's page (Tasks, docs/tasks-and-projects.md): any task from the Tasks store (_tasks.ts), the
 * maintenance plan's (with its item, steps, safety note and part) or yours, a reminder or a follow-up. Review change (laid
 * out like an appliance's page): the title with an edit pencil and its status, when it's due under it, then tabs with counts:
 * Overview (Details, each changed in place, Steps, ticked off as you go with a photo or video on each, Notes and Other
 * Links, with Actions beside them), Documents (files and links, and the steps' photos), Conversations and History.
 * Previous and Next go through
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
  // this page's own address, so an appliance opened from it comes back here
  const here = useLocation();
  const [params, setParams] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  const { tasks, all } = useTasks();
  const linkables = useLinkables(params.get('task') ?? 'hvac-filter');
  useMessagesChanged();
  const [dialog, setDialog] = useState<TaskDialogKind | 'edit' | 'part' | 'message' | 'call' | 'steps' | 'renew' | 'pay' | 'provider' | 'cost' | 'subtask' | 'convert' | null>(null);
  // Review change (follow-ups): "Not yet" on the pro's answer hides it until they write again
  const [notYet, setNotYet] = useState<string | null>(null);
  // Review change: which field Edit Task opens at (an item under the title), or the top (the pencil)
  const [editFocus, setEditFocus] = useState<EditFocus | undefined>(undefined);
  // A subtask marked done on its own page comes back here (?subdone=<its id>) with a note
  const [note, setNote] = useState<string | null>(() => {
    const sub = all.find((x) => x.id === params.get('subdone'));
    return sub ? `Marked done: ${sub.title}` : null;
  });
  // Review change (subtasks): the subtask Delete is asking about, and the warning when Mark Done is tried with subtasks
  // still open
  const [deleting, setDeleting] = useState<TaskT | null>(null);
  const [subWarn, setSubWarn] = useState(false);
  // Review change: Links' dropdown, opened by Link or by Actions' Link To…
  const [linkOpen, setLinkOpen] = useState(false);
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
  // Review change: your own tasks too (was a blank New Project from Plan): New Project is filled in from the task, and the
  // project it makes is linked back to it
  const hirePro = () => (d || (t.type !== 'Follow-up' && t.type !== 'Reminder') ? flow.go('C13', `?task=${id}${origin.carry}`) : flow.go('C13', '?from=plan'));
  // Review change: back to where the task was opened: a property's Tasks tab, or Tasks
  const finishDone = (cost?: number) => {
    const c = cost != null ? `&cost=${cost}` : '';
    // Review change (subtasks): a subtask goes back to its parent, ticked off there
    if (t.parent && all.some((x) => x.id === t.parent)) {
      completeTask(fresh, t, undefined, cost);
      return flow.go('C12', `?task=${t.parent}${origin.carry}&subdone=${id}`);
    }
    return params.get('from') === 'property' ? navigate(homeTab('plan', `&done=${id}${c}`)) : flow.go('C11', `?done=${id}${c}`);
  };
  // Review change: a task with an amount (what you expected it to cost) asks what it really cost first
  // Review change (subtasks): not while any subtask is still open: Subtasks says which, in view
  const markDone = () => {
    if (t.subtasksOpen > 0) {
      setSubWarn(true);
      return goTab('overview', '#hc-c12-subtasks-title');
    }
    return t.amount != null && t.type !== 'Reminder' && t.type !== 'Follow-up' ? setDialog('cost') : finishDone();
  };
  const startCheckUp = () => flow.go('C61', `?task=${id}`);
  const projectLink = t.project ?? t.links.find((l) => l.kind === 'Project' || l.kind === 'Quote');
  // The task's own appliance (its Appliance detail); any other appliance is listed in Links
  const applianceLink = t.links.find((l) => l.kind === 'Appliance' && !!t.system && l.title.toLowerCase() === t.system.toLowerCase());
  const servicePlan = () => flow.go('C69');
  const wantsPlan = !t.off && t.type === 'Upkeep' && !!t.repeat && !t.links.some((l) => l.kind === 'Service plan');

  // Opens one of the tabs below and brings it, or one thing on it (focus), into view: Documents' Open Steps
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
      const field = focus ? document.querySelector<HTMLElement>(focus) : null;
      if (field) return (field.scrollIntoView({ behavior: 'smooth', block: 'center' }), field.focus({ preventScroll: true }));
      document.querySelector('.hc-c12-page .hc-c79-tabs, .hc-c12-host .hc-section-switcher, #hc-c79-tabpanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Review change: the steps are yours to write or change on any task (a maintenance plan task starts with the plan's)
  const stepList = taskSteps(fresh, id);
  const total = stepList.length;
  const isTask = t.type !== 'Follow-up' && t.type !== 'Reminder';
  // Review change: a follow-up's pro and their conversation; a reminder's document and what it says
  const fu = useFollowUp(t, fresh, applianceLink?.id);
  const fact = factsOf(t);
  // Review change: Guides (videos and manuals) at the top of Steps, and each step's links into them
  const guideUi = useGuides(id, applianceLink?.id, stepList);
  const ticked = steps.done.filter((i) => i < total).length;
  const allTicked = total > 0 && ticked === total;
  const docCount = t.attachments.length + stepFiles.all.length;
  // Review change (quotes and projects are separate): Request Quotes (was both Get a Pro and Make It a Project, which now
  // do the same): the Request Quotes pop-up, filled in from the task (_request-quotes.tsx); the task links to it once it's
  // sent or saved as a draft. A draft already started for this task opens again
  const startedDraft = () => getOwnerJobs().find((j) => j.task === id && j.stage === 'draft');
  const jobFromTask = (): FromTask['job'] => {
    const item = homeItemsFor(fresh).find((i) => i.name.toLowerCase() === (t.system || '').toLowerCase());
    const others = t.links.filter((l) => l !== applianceLink);
    const description = [
      stepList.length > 0 && `Steps:\n${stepList.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
      t.notes,
      others.length > 0 && `Linked: ${others.map(linkLabel).join('; ')}`,
    ]
      .filter(Boolean)
      .join('\n\n');
    return { title: t.title, item: t.system, icon: t.icon, description, room: item?.where ?? '', roomItem: item?.id ?? '', task: id, base: `task=${id}${origin.carry}`, needBy: t.due ?? '', home: [], urgency: 0, quoteWindow: 0, stage: 'draft' };
  };
  const requestQuotes = () => {
    setDialog(null);
    const started = startedDraft();
    flow.go('C13', `?task=${id}${origin.carry}${started ? `&job=${started.id}` : ''}`);
  };
  // Review change: each type's own first button and actions. A follow-up messages its pro; a reminder's buttons fit what
  // it's about (Renew, Book a Check, Send the Paperwork, Pay, Add to Calendar); a task's are as before
  const provider = fact?.facts.provider;
  const shopText = () => `Help me shop around for ${t.title.charAt(0).toLowerCase()}${t.title.slice(1)}${provider ? `. It's with ${provider}${fact?.facts.amount ? ` at ${fact.facts.amount}` : ''}` : ''}${t.snoozed ?? t.due ? `, due ${dayLabel((t.snoozed ?? t.due)!, true)}` : ''}.`;
  const followUp = () => {
    if (!fu.agent) return setDialog(fu.by === 'Call' ? 'call' : 'message');
    fu.send(fu.agentText, { asAgent: true, channel: fu.by });
    setNote(`The Agent ${FOLLOW_PAST[fu.by]} ${fu.pro!.replace(/\.$/, '')} for you. You’ll see their answer here.`);
  };
  let kindMain: { label: string; onClick: () => void } | null = null;
  let kindRows: ActionRow[] = [];
  if (t.type === 'Follow-up') {
    // Review change: the button follows how you follow up (Text, Call, Email or Message Pro…), or the Agent does it now
    kindMain = fu.pro ? { label: fu.agent ? 'Have the Agent Follow Up Now' : `${FOLLOW_WORD[fu.by]} Pro…`, onClick: followUp } : fu.project ? { label: fu.project.kind === 'Quote' ? 'Open Quote' : 'Open Project', onClick: () => navigate(fu.project!.to) } : null;
    kindRows = [{ label: 'Ask Another Pro', icon: 'users', onClick: () => flow.go('C56', '?view=search') }];
  } else if (t.type === 'Reminder') {
    if (t.about === 'Renewal') {
      kindMain = { label: 'Renew…', onClick: () => setDialog('renew') };
      kindRows = [{ label: 'Shop Around', icon: 'sparkle', onClick: () => flow.go('C09', `?draft=${encodeURIComponent(shopText())}`) }];
    } else if (t.about === 'Expiry') {
      kindMain = { label: 'Book a Check Before It Ends', onClick: hirePro };
      if (provider) kindRows = [{ label: 'File a Claim…', icon: 'shield', onClick: () => setDialog('provider') }];
    } else if (t.about === 'Deadline' && fact) {
      kindMain = { label: fact.facts.needs ? 'Send the Paperwork' : `Open the ${fact.link.type ?? 'Document'}`, onClick: () => navigate(fact.link.to) };
    } else if (t.about === 'Payment') {
      kindMain = { label: 'Pay…', onClick: () => setDialog('pay') };
    } else if (t.about === 'Appointment') {
      kindMain = {
        label: 'Add to Calendar',
        onClick: () => {
          downloadEvent(t);
          setNote('Saved a calendar file for the day. Open it to add it to your calendar.');
        },
      };
    }
    if (provider && fact?.facts.phone && t.about !== 'Expiry') kindRows = [...kindRows, { label: `Call ${provider}…`, icon: 'phone', onClick: () => setDialog('provider') }];
  }
  // Review change (subtasks): Mark Done is grayed out while any subtask is open, with a note saying so (it opens Subtasks)
  const pending = t.subtasksOpen > 0 ? `${t.subtasksOpen} ${t.subtasksOpen === 1 ? 'subtask' : 'subtasks'} pending` : undefined;
  const showSubtasks = () => goTab('overview', '#hc-c12-subtasks-title');
  const mainAction: MainAction = t.off ? { label: 'Turn On', onClick: () => setDialog('off') } : (kindMain ?? { label: 'Mark Done', onClick: markDone, blocked: pending });
  // Review change: Actions in the order you'd reach for them: the task itself (Snooze, Skip, Change Schedule, Link To),
  // then doing it yourself (Do It Myself, Start Check-Up, Order Part), then getting help (a
  // follow-up's or reminder's own help, Request Quotes, Convert to Project, Get a Service Plan); Turn Off last
  const actionRows: ActionRow[] = [
    ...(!t.off && kindMain ? [{ label: 'Mark Done', icon: 'check' as IconName, onClick: markDone, blocked: pending }] : []),
    ...(!t.off ? [{ label: 'Snooze…', icon: 'clock' as IconName, onClick: () => setDialog('snooze') }] : []),
    ...(!t.off && t.repeat && t.due ? [{ label: 'Skip This Time…', icon: 'schedule' as IconName, onClick: () => setDialog('skip') }] : []),
    { label: 'Change Schedule…', icon: 'calendar', onClick: () => setDialog('schedule') },
    {
      label: 'Link To…',
      icon: 'link',
      onClick: () => {
        setLinkOpen(true);
        document.getElementById('hc-c12-links-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    },
    ...(!t.off && d && d.steps.length > 0 ? [{ label: 'Do It Myself', icon: 'tasks' as IconName, onClick: doItMyself }] : []),
    ...(t.kind === 'Check-up' && !t.off ? [{ label: 'Start Check-Up', icon: 'checklist' as IconName, onClick: startCheckUp }] : []),
    ...(!t.off && !t.parent ? [{ label: 'Add Subtask…', icon: 'plus' as IconName, onClick: () => setDialog('subtask') }] : []),
    ...(!t.off && d?.part ? [{ label: 'Order Part…', icon: 'cart' as IconName, onClick: () => setDialog('part') }] : []),
    ...(!t.off ? kindRows : []),
    ...(!t.off && !t.project && isTask ? [{ label: 'Request Quotes', icon: 'quote' as IconName, onClick: requestQuotes }] : []),
    // Review change: Convert to Project, for when you already know who's doing the work: it asks for the vendor first
    ...(!t.off && !t.project && isTask ? [{ label: 'Convert to Project…', icon: 'tasks' as IconName, onClick: () => setDialog('convert') }] : []),
    ...(wantsPlan ? [{ label: 'Get a Service Plan', icon: 'service' as IconName, onClick: servicePlan }] : []),
    ...(!t.off ? [{ label: 'Turn Off…', icon: 'close' as IconName, danger: true, onClick: () => setDialog('off') }] : []),
  ];

  // Review change: Previous and Next through the list (Tasks' order: by the date shown, turned-off ones last)
  const at = tasks.findIndex((x) => x.id === id);
  const prev = at > 0 ? tasks[at - 1] : undefined;
  const next = at >= 0 && at < tasks.length - 1 ? tasks[at + 1] : undefined;
  // Review change (subtasks): a subtask or the parent opens as a page of its own (Back returns here)
  const openRelated = (x: TaskT) => {
    const search = new URLSearchParams(params);
    search.set('task', x.id);
    search.delete('subdone');
    search.delete('tab');
    navigate({ search: search.toString() });
    window.scrollTo(0, 0);
  };
  const kids = t.subtasks.map((k) => all.find((x) => x.id === k)).filter((x): x is TaskT => !!x);
  const openKids = kids.filter((k) => !k.done);
  const parentTask = t.parent ? all.find((x) => x.id === t.parent) : undefined;
  // A tick marks a subtask done (one with an amount opens, to ask what it cost); taking the tick off opens it again
  const toggleKid = (k: TaskT) => {
    if (k.done) {
      reopenTask(fresh, k);
      return setNote(`Open again: ${k.title}`);
    }
    if (k.amount != null && k.type !== 'Reminder' && k.type !== 'Follow-up') return openRelated(k);
    completeTask(fresh, k);
    setNote(`Marked done: ${k.title}`);
  };
  // On a subtask: the task it's for (its page from the name), in Details
  const subOf = parentTask && (
    <div className="hc-c12-field">
      <span className="hc-c12-field__label">Subtask Of</span>
      <span className="hc-c12-field__value">
        <Button variant="link" onClick={() => openRelated(parentTask)}>
          {parentTask.title}
        </Button>
      </span>
      <span className="hc-small hc-muted">{parentTask.ref} · needs this done first</span>
    </div>
  );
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
  // Review change (Add Task's new fields): what it last really cost, who does it, how you're reminded (no Property: you're
  // in the property already)
  const lastCost = t.history.find((h) => h.what === 'Done' && h.cost != null);
  const byText = t.remindBy && !(t.remindBy.length === 1 && t.remindBy[0] === 'In the App') ? t.remindBy.join(', ') : undefined;
  const remindSub = (base?: string) => [base, byText].filter(Boolean).join(' · ') || undefined;
  const [itemName, ...modelParts] = (d?.item ?? t.system).split(' · ');
  const savedTask = id.includes('~');
  // The model under the appliance: the linked appliance's (it follows a change in Links), else the plan's
  const linkedItem = applianceLink ? homeItemsFor(fresh).find((i) => i.id === applianceLink.id) : undefined;
  const planModel = fresh && !savedTask ? '' : modelParts.join(' · ');
  const itemModel = linkedItem ? (linkedItem.model === 'Not added' ? '' : linkedItem.model) : t.system.toLowerCase() === itemName.toLowerCase() ? planModel : '';
  const readOnly = (label: string, value: ReactNode, sub?: ReactNode) => (
    <div className="hc-c12-field">
      <span className="hc-c12-field__label">{label}</span>
      <span className="hc-c12-field__value">{value}</span>
      {sub && <span className="hc-small hc-muted">{sub}</span>}
    </div>
  );
  // Review change: Priority, Due Date, Repeats and Reminder under the title, each an icon and what it's set to. Each is a
  // button that opens Edit Task at that field (the only place they change; the pencil opens it at the top)
  const dueDay = t.snoozed ?? t.due;
  // How soon it's due: "17 days overdue" (red), "Today", "Tomorrow", "In 10 days"
  const dueIn = dueDay && !t.off ? daysBetween(TODAY, dueDay) : null;
  const dueSoon =
    dueIn == null ? null : dueIn < 0 ? `${-dueIn} day${dueIn === -1 ? '' : 's'} overdue` : dueIn === 0 ? 'Today' : dueIn === 1 ? 'Tomorrow' : `In ${dueIn} days`;
  const metaItem = (key: EditFocus, icon: ReactNode, label: string, value: ReactNode, sub?: ReactNode, subTone?: 'danger') => (
    <li key={key} className="hc-c12-meta__item">
      <button
        type="button"
        className="hc-c12-meta__btn hc-focus-ring"
        aria-label={`${label}: ${typeof value === 'string' ? value : ''}${typeof sub === 'string' ? `, ${sub}` : ''}. Change in Edit Task`}
        title={`Change ${label.toLowerCase()}`}
        onClick={() => {
          setEditFocus(key);
          setDialog('edit');
        }}
      >
        <span className="hc-c12-meta__icon" aria-hidden>
          {icon}
        </span>
        <span className="hc-c12-meta__text" aria-hidden>
          <span className="hc-small hc-muted">{label}</span>
          <span className="hc-medium-semibold">{value}</span>
          {sub && <span className={subTone === 'danger' ? 'hc-small hc-c12-meta__sub--danger' : 'hc-small hc-muted'}>{sub}</span>}
        </span>
      </button>
    </li>
  );
  const scheduleStrip = (
    <ul className={mobile ? 'hc-c12-meta hc-c12-meta--mobile' : 'hc-c12-meta'} aria-label="Priority and schedule">
      {metaItem('priority', <PriorityMark priority={t.priority} decorative large />, 'Priority', t.priority)}
      {metaItem(
        'due',
        <Icon name="calendar" size={20} />,
        t.type === 'Follow-up' ? 'Follow Up On' : 'Due Date',
        t.off ? 'Turned off' : dueDay ? dayLabel(dueDay, true) : 'Someday',
        [dueSoon, t.snoozed && `snoozed from ${dayLabel(t.due!)}`].filter(Boolean).join(' · ') || undefined,
        dueIn != null && dueIn < 0 ? 'danger' : undefined,
      )}
      {/* Review change: a follow-up or reminder that doesn't repeat leaves Repeats off (it's still in Edit Task) */}
      {(isTask || t.repeat) && !t.parent && metaItem('repeat', <Icon name="schedule" size={20} />, 'Repeats', t.repeat ? repeatLabel(t.repeat) : 'Doesn’t repeat', t.repeat ? countedLabel(t.repeat) : undefined)}
      {t.type === 'Reminder'
        ? metaItem('remind', <Icon name="notification" size={20} />, 'Alerts', alertsLabel(t.alerts), remindSub(alertsSub(t)))
        : metaItem('remind', <Icon name="notification" size={20} />, 'Remind Me', t.due && t.alerts?.length ? alertsLabel(t.alerts) : 'No reminder', t.due ? remindSub(alertsSub(t)) : undefined)}
    </ul>
  );
  // (an appliance taken off in Links leaves None)
  const applianceValue = t.system;
  // Every link but the appliance (it has its own field): the project first, as the task's project comes with it
  const allLinks = [...(t.project && !t.links.some((l) => linkKey(l) === linkKey(t.project!)) ? [t.project] : []), ...t.links.filter((l) => l !== applianceLink)];
  const linkOptions = [...allLinks.filter((l) => !LINK_KINDS.flatMap((k) => linkables[k]).some((x) => linkKey(x) === linkKey(l))), ...LINK_KINDS.flatMap((k) => linkables[k])];
  const location = homeItemsFor(fresh).find((i) => i.name.toLowerCase() === applianceValue.toLowerCase())?.where;
  const locationRoom = location ? loadRooms(fresh).find((r) => r.name.toLowerCase() === location.toLowerCase()) : undefined;
  // Review change: a follow-up's Details: the pro, the project, what you're waiting on and their last reply; their answer
  // after you message them asks "Got the quote?"; days with no answer offer Nudge Again and Ask Another Pro
  const lastPro = fu.lastFromPro;
  // Review change (follow-up and reminder layout): each has its own first card, as in Add Task's The Follow-up and The
  // Reminder: a line saying what it's about, then that section's fields. Details below keeps From (and Amount or Last
  // Done) and Links
  const proName = fu.pro && (fu.chatId ? (
    <Button variant="link" onClick={() => openConvoDock(fu.chatId!, fu.convoId)}>
      {fu.pro}
    </Button>
  ) : (
    fu.pro
  ));
  const projectName = fu.project && (
    <Button variant="link" onClick={() => navigate(fu.project!.to)}>
      {fu.project.title.charAt(0).toLowerCase() + fu.project.title.slice(1)}
    </Button>
  );
  const followLead = (
    <p className="hc-c12-lead hc-large">
      Waiting on {waitingWord(t.waitingOn)}
      {proName && <> from {proName}</>}
      {projectName && <> for the {projectName}</>}.
    </p>
  );
  const followDetails = (
    <>
      <div className="hc-c12-fields hc-c12-fields--line">
        {readOnly('Waiting On', t.waitingOn ?? 'Not set', t.waitingOn ? undefined : 'Set it in Edit Task')}
        {readOnly('Follow Up By', followByLabel(fu.by), fu.agent ? 'The Agent does it' : 'You do it')}
        {!fu.pro && readOnly('Pro', 'Not picked yet', fu.project?.detail)}
        {fu.project?.ref && readOnly(fu.project.kind, fu.project.ref, fu.project.detail?.split(' · ').slice(1).join(' · ') || undefined)}
        {readOnly('Last Reply', lastPro ? dayLabel(msgDay(lastPro), true) : 'No reply yet', lastPro ? agoText(lastPro) : undefined)}
      </div>
      {fu.replied && !t.off && notYet !== lastPro?.id && (
        <div className="hc-c12-answer">
          <Banner tone="success" title={`${fu.pro} replied`}>
            Got {waitingWord(t.waitingOn)}? Mark it done, or keep waiting.
          </Banner>
          <div className="hc-c12-replied">
            <Button size="small" disabled={!!pending} onClick={markDone}>
              Yes, Mark Done
            </Button>
            <Button size="small" variant="secondary" onClick={() => setNotYet(lastPro!.id)}>
              Not Yet
            </Button>
            {pending && (
              <Button size="small" variant="link" onClick={showSubtasks}>
                {pending}
              </Button>
            )}
          </div>
        </div>
      )}
      {!fu.replied && !t.off && fu.quietDays != null && fu.quietDays >= 3 && (
        <div className="hc-c12-answer">
          <Banner tone="warning" title={`No reply in ${fu.quietDays} days`}>
            {fu.pro} hasn’t answered your last message.
          </Banner>
          <div className="hc-c12-replied">
            <Button size="small" onClick={followUp}>
              {fu.agent ? 'Have the Agent Nudge Again' : 'Nudge Again'}
            </Button>
            <Button size="small" variant="secondary" onClick={() => flow.go('C56', '?view=search')}>
              Ask Another Pro
            </Button>
          </div>
        </div>
      )}
      <LatestReply fu={fu} />
    </>
  );
  // Review change: a reminder's Details: what it's about, what it costs, its alerts; then what the document behind it says
  const ends = fact?.facts.ends;
  const reminderLead = (
    <p className="hc-c12-lead hc-large">
      {[t.about, fact ? `${fact.link.title}${ends ? ` ${ends < TODAY ? 'ended' : 'ends'} ${dayLabel(ends, true)}` : ''}` : t.title].filter(Boolean).join(': ')}.
    </p>
  );
  const reminderDetails = (
    <>
      <div className="hc-c12-fields hc-c12-fields--line">
        {readOnly('About', t.about ?? 'Not set', t.about ? undefined : 'Set it in Edit Task')}
        {(t.amount != null || !!fact?.facts.amount) && readOnly(
          'Amount',
          t.amount != null ? money(t.amount) : (fact?.facts.amount ?? 'None'),
          t.amount != null ? 'Shows in Budget' : fact?.facts.amount ? `From the ${(fact.link.type ?? 'document').toLowerCase()}` : undefined,
        )}
        {readOnly('Remind Me By', t.remindBy?.length ? t.remindBy.join(', ') : 'In the App')}
      </div>
      {fact && (
        <section className="hc-c12-docfacts" aria-labelledby="hc-c12-docfacts-title">
          <div className="hc-c12-docfacts__head">
            <h3 id="hc-c12-docfacts-title" className="hc-medium-semibold">
              From the {fact.link.title}
            </h3>
            <Button variant="tertiary" size="small" onClick={() => navigate(fact.link.to)}>
              Open It
            </Button>
          </div>
          <FactsList facts={fact.facts} />
        </section>
      )}
    </>
  );
  const kindCard = !isTask && (
    <Card className={card('hc-c12-kind')} padding="large" gap={4} aria-labelledby="hc-c12-kind-title">
      <div className="hc-c12-kind__head">
        <h2 id="hc-c12-kind-title" className="hc-large-bold">
          {t.type === 'Follow-up' ? 'The Follow-up' : 'The Reminder'}
        </h2>
        {t.type === 'Follow-up' ? followLead : reminderLead}
      </div>
      {t.type === 'Follow-up' ? followDetails : reminderDetails}
    </Card>
  );
  const detailsCard = (
    <Card className={card()} padding="large" gap={4} aria-labelledby="hc-c12-details-title">
      <ExplainedTitle k="task-schedule">
        <h2 id="hc-c12-details-title" className="hc-large-bold">
          Details
        </h2>
      </ExplainedTitle>
      {/* Review change: one line at full width: From, Appliance, Location, Who Does It, Last Done. The appliance is read
          here (its name opens its page); it's changed in Edit Task */}
      {!isTask ? (
        <div className="hc-c12-fields hc-c12-fields--line">
          {readOnly('From', t.source, t.ref)}
          {subOf}
          {t.type === 'Follow-up' && t.amount != null && readOnly('Amount', money(t.amount))}
          {t.type === 'Reminder' && (t.repeat || lastDone) && readOnly('Last Done', lastDone ? dayLabel(lastDone.date, true) : 'Not yet', lastDone ? (lastDone.by === 'You' ? 'By you' : lastDone.by) : undefined)}
        </div>
      ) : (
      <div className="hc-c12-fields hc-c12-fields--line">
        {readOnly('From', t.source, t.ref)}
        {subOf}
        {readOnly(
          'Appliance',
          applianceValue ? (
            applianceLink ? (
              <Button variant="link" onClick={() => navigate(itemPath(applianceLink.id, { task: { back: here.pathname + here.search, ref: t.ref } }))}>
                {applianceValue}
              </Button>
            ) : (
              applianceValue
            )
          ) : (
            'None'
          ),
          itemModel || undefined,
        )}
        {/* Location, where the appliance is (it follows the appliance; a room opens its page) */}
        {readOnly(
          'Location',
          locationRoom ? (
            <Button variant="link" onClick={() => navigate(roomPath(locationRoom.id, undefined, { back: here.pathname + here.search, ref: t.ref }))}>
              {location}
            </Button>
          ) : (
            location ?? 'Not set'
          ),
          location ? 'Where the appliance is' : applianceValue ? 'Comes from the appliance' : undefined,
        )}
        {t.amount != null && readOnly('Amount', money(t.amount), lastCost ? `Expected · last cost ${money(lastCost.cost!)}` : 'What you expect it to cost')}
        {t.amount == null && lastCost && readOnly('Last Cost', money(lastCost.cost!), dayLabel(lastCost.date, true))}
        {t.assignee && t.assignee !== 'Me'
          ? readOnly('Who Does It', t.assignee === 'A Pro' ? 'A pro' : t.assignee, t.assignee === 'A Pro' ? 'Hire a Pro when it’s due' : undefined)
          : t.kind
            ? readOnly('Who Does It', t.kind === 'Check-up' ? 'You (a check-up)' : t.kind === 'DIY' ? 'You (DIY)' : 'A pro', d ? `${d.time} · ${d.cost}` : undefined)
            : t.assignee && readOnly('Who Does It', 'You')}
        {readOnly('Last Done', lastDone ? dayLabel(lastDone.date, true) : 'Not yet', lastDone ? (lastDone.by === 'You' ? 'By you' : lastDone.by) : undefined)}
      </div>
      )}
      {/* Review change: Links, at the foot of Details as Guides are in Steps (was the Other Links card, and Project here) */}
      <section className="hc-c12-links-sub" aria-labelledby="hc-c12-links-title">
        <LinkPicker
          title={
            <h3 id="hc-c12-links-title" className="hc-medium-semibold">
              Links{allLinks.length > 0 && <span className="hc-muted"> ({allLinks.length})</span>}
            </h3>
          }
          inline={mobile}
          options={linkOptions}
          chosen={allLinks.map(linkKey)}
          open={linkOpen}
          onOpenChange={setLinkOpen}
          onToggle={(l, on) => {
            if (on) linkTask(fresh, id, l, t.title);
            else unlinkTask(fresh, id, l, t.title);
            setNote(`${on ? 'Linked' : 'Unlinked'} ${linkLabel(l)}.`);
          }}
        />
        {allLinks.length === 0 ? (
          <p className="hc-small hc-muted">Link an appliance, project, service plan, document or budget item. It shows on both.</p>
        ) : (
          <LinkRows
            links={allLinks}
            onOpen={(l) => navigate(l.to)}
            canRemove={(l) => !(t.project && linkKey(l) === linkKey(t.project) && !t.links.some((x) => linkKey(x) === linkKey(l)))}
            onRemove={(l) => {
              unlinkTask(fresh, id, l, t.title);
              setNote(`Unlinked ${linkLabel(l)}.`);
            }}
          />
        )}
      </section>
    </Card>
  );

  // Steps ticked off as you go (saved for the visit, cleared when it's done), the safety note first; a photo or video can
  // go on each step; once every step is ticked, Mark done is offered right there
  const stepsCard = isTask && (
    <Card className={card('hc-c12-steps')} padding="large" gap={3} aria-labelledby="hc-c12-steps-title">
      <div className="hc-c12-card-head">
        <ExplainedTitle k="task-steps">
          {/* Review change: Edit Steps is a pencil (a plus with none yet) beside the title, like Edit task by the task's name */}
          <div className="hc-c12-title-row">
            <h2 id="hc-c12-steps-title" className="hc-large-bold" tabIndex={-1}>
              Steps
            </h2>
            <Button
              variant="tertiary"
              size="small"
              icon={total ? 'edit' : 'plus'}
              aria-label={total ? 'Edit steps' : 'Add steps'}
              title={total ? 'Edit steps' : 'Add steps'}
              className="hc-c12-pencil"
              onClick={() => setDialog('steps')}
            />
          </div>
        </ExplainedTitle>
        {ticked > 0 && (
          <div className="hc-c12-card-head__tools">
            <Button variant="tertiary" size="small" onClick={steps.reset}>
              Clear Ticks
            </Button>
          </div>
        )}
      </div>
      {d?.safety && (
        <Banner tone="warning" title="Safety first">
          {d.safety}
        </Banner>
      )}
      {guideUi.section}
      {total === 0 && <p className="hc-medium hc-muted">No steps yet. Break it into steps you can tick off as you go.</p>}
      {total > 0 && (
      <>
      <div className="hc-c12-progress">
        <span className="hc-small hc-muted" id="hc-c12-progress-label">
          {ticked} of {total} done
        </span>
        <span className="hc-c12-progress__bar" role="progressbar" aria-labelledby="hc-c12-progress-label" aria-valuemin={0} aria-valuemax={total} aria-valuenow={ticked}>
          <span style={{ width: `${(ticked / total) * 100}%` }} />
        </span>
      </div>
      <ol className="hc-c12-checklist">
        {stepList.map((s, i) => (
          <li key={`${i}-${s}`} className={steps.done.includes(i) ? 'is-done' : undefined}>
            <div className="hc-c12-step__main">
              <Checkbox
                label={
                  <>
                    <span className="hc-c12-checklist__no">{i + 1}.</span> {s}
                  </>
                }
                checked={steps.done.includes(i)}
                onChange={() => steps.toggle(i)}
              />
              {guideUi.stepLinks(i)}
            </div>
            <StepMedia i={i} files={stepFiles.of(i)} onChange={(list) => stepFiles.set(i, list)} onLink={guideUi.linkStep && (() => guideUi.linkStep!(i))} />
          </li>
        ))}
      </ol>
      </>
      )}
      {allTicked && !t.off && (
        <div className="hc-c12-alldone" role="status">
          <Icon name="success" size={20} />
          {t.subtasksOpen > 0 ? (
            <p className="hc-medium">
              <span className="hc-medium-semibold">All steps done.</span> Finish {t.subtasksOpen === 1 ? 'its subtask' : `its ${t.subtasksOpen} subtasks`} below, then mark it done.
            </p>
          ) : (
            <>
              <p className="hc-medium">
                <span className="hc-medium-semibold">All steps done.</span> Mark it done to log it{t.repeat ? ' and set the next one' : ''}.
              </p>
              <Button size="small" onClick={markDone}>
                Mark Done
              </Button>
            </>
          )}
        </div>
      )}
    </Card>
  );
  // Review change: Order Part (Actions) shows the part the task needs in a pop-up (was a Need a part? card under the steps)
  const partDialog = dialog === 'part' && d?.part && (
    <OrderPartDialog
      part={d.part}
      onCancel={() => setDialog(null)}
      onBuy={() => {
        setDialog(null);
        setNote(`${d.part!.name}: buy it on our parts partner’s site.`);
      }}
    />
  );

  // Review change (subtasks): under Steps, the tasks that must be done before this one: each a task of its own (its page
  // from the arrow), ticked off or deleted here; Add Subtask opens the Add Task form
  const doneOn = (k: TaskT) => k.history.find((x) => x.what === 'Done')?.date;
  const subtasksCard = !t.parent && (
    <Card className={card('hc-c12-subtasks')} padding="large" gap={3} aria-labelledby="hc-c12-subtasks-title">
      <div className="hc-c12-card-head">
        <ExplainedTitle k="task-subtasks">
          <h2 id="hc-c12-subtasks-title" className="hc-large-bold" tabIndex={-1}>
            Subtasks
          </h2>
        </ExplainedTitle>
      </div>
      {subWarn && openKids.length > 0 && (
        <Banner tone="warning" title={`Finish ${openKids.length === 1 ? 'its subtask' : `its ${openKids.length} subtasks`} first`} onClose={() => setSubWarn(false)}>
          {openKids.map((k) => k.title).join(', ')} {openKids.length === 1 ? 'is' : 'are'} still open. Once {openKids.length === 1 ? 'it’s' : 'they’re'} done, you can mark this task done.
        </Banner>
      )}
      {kids.length === 0 ? (
        <p className="hc-medium hc-muted">No subtasks yet. Add the jobs that have to be done before this one is; each is a task of its own.</p>
      ) : (
        <>
          <div className="hc-c12-progress">
            <span className="hc-small hc-muted" id="hc-c12-subprogress-label">
              {kids.length - openKids.length} of {kids.length} done
            </span>
            <span className="hc-c12-progress__bar" role="progressbar" aria-labelledby="hc-c12-subprogress-label" aria-valuemin={0} aria-valuemax={kids.length} aria-valuenow={kids.length - openKids.length}>
              <span style={{ width: `${((kids.length - openKids.length) / kids.length) * 100}%` }} />
            </span>
          </div>
          <ul className="hc-c12-subtasks__list">
            {kids.map((k) => (
              <li key={k.id} className={k.done ? 'is-done' : undefined}>
                <Checkbox label={k.title} checked={k.done} onChange={() => toggleKid(k)} />
                <span className="hc-small hc-muted hc-c12-subtasks__meta">
                  <PriorityMark priority={k.priority} />
                  {[k.ref, k.done ? `Done ${doneOn(k) ? dayLabel(doneOn(k)!) : ''}`.trim() : shownDue(k) ? `Due ${dayLabel(shownDue(k)!)}` : 'Someday'].join(' · ')}
                </span>
                {!k.done && (k.status === 'Overdue' || k.status === 'Due soon' || k.status === 'With a pro') && <StatusPill label={k.status} tone={k.tone} />}
                <span className="hc-c12-subtasks__tools">
                  <button type="button" className="hc-c12-subtasks__btn hc-focus-ring" aria-label={`Delete ${k.title}`} title={`Delete ${k.title}`} onClick={() => setDeleting(k)}>
                    <Icon name="delete" size={20} />
                  </button>
                  <button type="button" className="hc-c12-subtasks__btn hc-c12-subtasks__btn--open hc-focus-ring" aria-label={`Open ${k.title}`} title={`Open ${k.title}`} onClick={() => openRelated(k)}>
                    <Icon name="arrow-back" size={20} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {!t.off && (
        <Button variant="secondary" leadingIcon="plus" className="hc-c12-subtasks__add" onClick={() => setDialog('subtask')}>
          Add Subtask
        </Button>
      )}
    </Card>
  );
  const actionsCard = <ActionsCard main={mobile ? undefined : mainAction} rows={actionRows} className={card('hc-c12-actions-card')} onBlocked={showSubtasks} />;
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
          {kindCard}
          {detailsCard}
          {stepsCard}
          {subtasksCard}
          {actionsCard}
          {notesCard}
        </div>
      ) : (
        <div className="hc-c12-overview">
          <div className="hc-c12-panel">
            {kindCard}
            {detailsCard}
            {stepsCard}
            {subtasksCard}
            {notesCard}
          </div>
          <aside className="hc-c12-overview__side">{actionsCard}</aside>
        </div>
      ),
    },
    {
      id: 'documents',
      label: 'Documents',
      count: docCount,
      content: (
        <div className="hc-c12-panel">
          <DocumentsCard t={t} fresh={fresh} className={card()} stepFiles={stepFiles.all} onStep={() => goTab('overview', '#hc-c12-steps-title')} />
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

  // Review change: beside the title, what kind it is (Task, Reminder or Follow-up, with its icon, as Add Task shows them),
  // in place of the status (how soon it's due is under Due Date)
  const typeInfo = TYPE_CHOICES.find((x) => x.id === typeLabel(t.type))!;
  const pill = (
    <span className="hc-c12-type">
      <Icon name={typeInfo.icon} size={16} />
      {typeInfo.label}
    </span>
  );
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
    deleting ? (
      <FormDialog
        title="Delete This Subtask?"
        description={`${deleting.ref} · ${deleting.title} is removed for good, with its steps, notes and history. This can’t be undone.`}
        fields={[]}
        values={{}}
        submitLabel="Delete"
        submitVariant="destructive"
        onSave={() => {
          deleteSubtask(fresh, t, deleting);
          setNote(`Deleted subtask: ${deleting.title}`);
          setDeleting(null);
          // its row is gone: focus goes to the card's title
          window.setTimeout(() => document.getElementById('hc-c12-subtasks-title')?.focus({ preventScroll: true }), 0);
        }}
        onCancel={() => setDeleting(null)}
      />
    ) : dialog === 'subtask' ? (
      <AddTaskDialog fresh={fresh} parent={t} onSaved={(_, title) => done(`Added subtask: ${title}`)} onCancel={() => setDialog(null)} />
    ) : dialog === 'convert' ? (
      <AddProjectDialog
        task={{ job: startedDraft() ?? jobFromTask(), edit: { priority: t.priority, extras: t.attachments.length ? JSON.stringify({ notes: '', attachments: t.attachments }) : undefined } }}
        onAdded={(job) => navigate(`${ownerJobHref(getOwnerJobs().find((j) => j.id === job)!, 'plan')}&booked=1`)}
        onQuotes={requestQuotes}
        onCancel={() => setDialog(null)}
      />
    ) : dialog === 'edit' ? (
      <EditTaskDialog task={t} fresh={fresh} focus={editFocus} onDone={done} onCancel={() => setDialog(null)} />
    ) : dialog === 'part' ? (
      partDialog
    ) : dialog === 'message' ? (
      <MessageProDialog
        fu={fu}
        onSent={() => {
          setDialog(null);
          // The nudge moves an earlier due date to 3 days out (nudgeTask)
          const back = addDays(TODAY, 3);
          const moved = !t.due || t.due < back;
          setNote(`${fu.by === 'Text' ? 'Texted' : fu.by === 'Email' ? 'Emailed' : 'Sent to'} ${fu.pro!.replace(/\.$/, '')}.${moved ? ` If there’s no answer, it’s due again ${dayLabel(back)}.` : ''}`);
        }}
        onCancel={() => setDialog(null)}
      />
    ) : dialog === 'cost' ? (
      <FormDialog
        title="What Did It Cost?"
        description={`You expected ${money(t.amount ?? 0)}. What it really cost goes in History, so you know next time.`}
        values={{ cost: String(t.amount ?? '') }}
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
          setDialog(null);
          finishDone(s ? Number(s) : undefined);
        }}
        onCancel={() => setDialog(null)}
      />
    ) : dialog === 'call' ? (
      <CallProDialog
        fu={fu}
        onLogged={() => {
          setDialog(null);
          setNote(`Logged your call with ${fu.pro!.replace(/\.$/, '')}.`);
        }}
        onCancel={() => setDialog(null)}
      />
    ) : dialog === 'steps' ? (
      <StepsDialog
        steps={stepList}
        plan={!!d && d.steps.length > 0}
        onSave={(list) => {
          setTaskSteps(fresh, t, list);
          setDialog(null);
          setNote('Saved the steps.');
        }}
        onCancel={() => setDialog(null)}
      />
    ) : dialog === 'renew' || dialog === 'pay' || dialog === 'provider' ? (
      <DayDialog
        title={dialog === 'renew' ? `Renew: ${fact?.link.title ?? t.title}` : dialog === 'pay' ? `Pay: ${t.title}` : t.about === 'Expiry' ? `File a Claim with ${provider}` : `Call ${provider}`}
        lead={
          dialog === 'renew'
            ? `Renew with ${provider ?? 'your provider'}, or shop around first. Mark it renewed once it’s done${t.repeat ? ' and next year’s reminder is set' : ''}.`
            : dialog === 'pay'
              ? `${t.amount != null ? `${money(t.amount)}. ` : ''}Pay it with ${provider ?? 'the company'}, then mark it paid.`
              : t.about === 'Expiry'
                ? 'Claim anything that’s wrong before it ends. Have the number ready when you call.'
                : 'Have the number ready when you call.'
        }
        facts={fact?.facts}
        submitLabel={dialog === 'renew' ? 'Mark Renewed' : dialog === 'pay' ? 'Mark Paid' : 'Done'}
        onSubmit={() => {
          setDialog(null);
          if (dialog !== 'provider') markDone();
        }}
        onCancel={() => setDialog(null)}
      />
    ) : (
      dialog && <TaskDialog kind={dialog} task={t} fresh={fresh} onDone={done} onCancel={() => setDialog(null)} />
    );
  const tabsEl = <PageTabs tabs={tabs} label="Task sections" />;
  const pencil = (
    <Button variant="tertiary" size="small" icon="edit" aria-label="Edit task" title="Edit task" className="hc-c12-pencil" onClick={() => (setEditFocus(undefined), setDialog('edit'))} />
  );
  if (mobile) {
    return (
      <MobileShell
        className="hc-c12-host"
        header={{
          title: 'Task',
          action: pencil,
        }}
        bottom={<BottomActions primaryLabel={mainAction.label} onPrimary={mainAction.onClick} primaryDisabled={!!mainAction.blocked} secondaryLabel={mainAction.blocked} onSecondary={showSubtasks} />}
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
        {guideUi.dialogs}
        <NotesPopup target={noteTarget} seed={noteSeed} />
      </MobileShell>
    );
  }

  return (
    <WebShell nav={origin.nav} section={origin.nav === 'house' ? propertyMenu.menu : undefined}>
      <div className="hc-c12-web hc-c12-page">
        <div className="hc-c12-crumbs">
          {/* Review change: the breadcrumb ends with the task's number (T-5102); its name is the title below */}
          {/* Review change (subtasks): a subtask's trail goes through its parent: Tasks / <parent's T-####> / T-#### */}
          <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={parentTask ? [...origin.trail, { label: parentTask.ref, to: `${screenPath('C12')}?task=${parentTask.id}${origin.carry}` }] : origin.trail} current={t.ref} />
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
      {guideUi.dialogs}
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
 * Opening one shows it large with Replace and Remove. Review change: when the task has guides, + opens a menu: Add Photo
 * or Video, or Link to a Guide (a moment in a video, a page of a manual).
 */
function StepMedia({ i, files, onChange, onLink }: { i: number; files: TaskAttachment[]; onChange: (list: TaskAttachment[]) => void; onLink?: () => void }) {
  const [menu, setMenu] = useState(false);
  const menuBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => !menuBox.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [menu]);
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
      {onLink ? (
        <div
          ref={menuBox}
          className="hc-c12-media__more"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && menu) (e.stopPropagation(), setMenu(false), addBtn.current?.focus());
          }}
        >
          <button ref={addBtn} type="button" className="hc-c12-media__add hc-focus-ring" aria-label={`Add to step ${i + 1}`} title="Add a photo, video or guide link" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            <Icon name="plus" size={20} />
          </button>
          {menu && (
            <div className="hc-c12-menu" role="menu" aria-label={`Add to step ${i + 1}`}>
              <button type="button" role="menuitem" className="hc-c12-menu__item" autoFocus onClick={() => (setMenu(false), browse(null))}>
                <Icon name="plus" size={20} />
                Add Photo or Video
              </button>
              <button type="button" role="menuitem" className="hc-c12-menu__item" onClick={() => (setMenu(false), onLink())}>
                <Icon name="play" size={20} />
                Link to a Guide…
              </button>
            </div>
          )}
        </div>
      ) : (
        <button ref={addBtn} type="button" className="hc-c12-media__add hc-focus-ring" aria-label={`Add a photo or video to step ${i + 1}`} title="Add a photo or video" onClick={() => browse(null)}>
          <Icon name="plus" size={20} />
        </button>
      )}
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
