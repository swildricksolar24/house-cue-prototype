import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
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
import { homeItems } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { newHomeowner, shortName, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { homeTab } from './_home-links';
import { findPlanTask } from './_saved-tasks';
import { jobIconKind, TaskIcon } from './_task-icon';
import { taskOrigin } from './_finding-pros';
import { usePropertyMenu } from './_property-menu';
import {
  addDays,
  countedLabel,
  dayLabel,
  HISTORY_DONE,
  linkKey,
  linkLabel,
  linkType,
  remindLabel,
  repeatLabel,
  repeatLong,
  setAttachments,
  setNotes,
  setPriority,
  unlinkTask,
  useStepsDone,
  useTask,
  useTasks,
  type HistoryWhat,
  type LinkKind,
  type Task as TaskT,
  type TaskType,
} from './_tasks';
import { PriorityButtons, PriorityMark } from './_task-fields';
import { AttachmentsEditor } from './_task-attachments';
import { EditTaskDialog, TaskDialog, type TaskDialogKind } from './_task-dialogs';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { PageTabs, type PageTab } from './_page-tabs';
import './C79-portfolio-dashboard.css';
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
const TYPE_WORD: Record<TaskType, string> = { Upkeep: 'Upkeep', 'Your task': 'Task', Reminder: 'Reminder', 'Follow-up': 'Follow-up' };

type Action = { label: string; onClick: () => void };
/** Each task action's icon, for when it's in More */
const ACTION_ICON: Record<string, IconName> = {
  'Mark done': 'check',
  'Hire a pro': 'users',
  'Do it myself': 'tasks',
  'Start check-up': 'tasks',
  'Get a service plan': 'service',
  'Message the pro': 'chat',
  'Open project': 'orders',
};
type MenuItem = { label: string; icon?: IconName; onClick: () => void; danger?: boolean } | 'divider';

/**
 * Review change (task page): More, the task's less-used actions. On the web a menu under its button (arrow keys move, Esc
 * closes and returns to the button, a click outside closes it); on a phone a sheet from the bottom, as the app's others.
 */
function MoreMenu({ items, mobile }: { items: MenuItem[]; mobile: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = () => wrap.current?.querySelector<HTMLButtonElement>('.hc-button');
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    if (mobile) return;
    const outside = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open, mobile]);
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger()?.focus();
  };
  const keys = (e: React.KeyboardEvent) => {
    const all = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') return e.stopPropagation(), close();
    if (e.key === 'Tab') return close(false);
    const to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  };
  const list = (
    <div ref={menu} className="hc-c12-menu" role="menu" aria-label="More actions" onKeyDown={keys}>
      {items.map((it, i) =>
        it === 'divider' ? (
          <div key={`d${i}`} className="hc-c12-menu__divider" role="separator" />
        ) : (
          <button
            key={it.label}
            type="button"
            role="menuitem"
            className={['hc-c12-menu__item', it.danger && 'hc-c12-menu__item--danger'].filter(Boolean).join(' ')}
            onClick={() => {
              close(false);
              it.onClick();
            }}
          >
            {it.icon ? <Icon name={it.icon} size={20} /> : <span className="hc-c12-menu__blank" aria-hidden />}
            {it.label}
          </button>
        ),
      )}
    </div>
  );
  return (
    <span ref={wrap} className="hc-c12-more">
      <Button
        variant={mobile ? 'tertiary' : 'secondary'}
        size={mobile ? 'small' : 'medium'}
        icon="more"
        aria-label="More actions"
        title="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      />
      {open &&
        (mobile ? (
          createPortal(
          <div className="hc-c12-overlay">
            <button type="button" className="hc-c12-scrim" aria-label="Close" tabIndex={-1} onClick={() => close()} />
            <div className="hc-c12-sheet hc-c12-sheet--menu">
              <span className="hc-c12-grabber" aria-hidden />
              {list}
            </div>
          </div>,
            wrap.current?.closest('.hc-c12-host') ?? document.body,
          )
        ) : (
          list
        ))}
    </span>
  );
}

/** Review change: the line under the title, as Add Task's summary: ● High · Upkeep · DIY · Every 3 months · T-5102 · Maintenance plan */
function TaskSummary({ t }: { t: TaskT }) {
  const items: ReactNode[] = [
    <span className="hc-c12-summary__pri">
      <PriorityMark priority={t.priority} decorative /> {t.priority} priority
    </span>,
    TYPE_WORD[t.type],
    t.kind,
    t.repeat ? repeatLabel(t.repeat) : 'Once',
    t.ref,
    t.source,
    t.safety && 'Safety task',
  ].filter(Boolean);
  return (
    <p className="hc-small hc-muted hc-c12-summary">
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden>·</span>}
          <span>{item}</span>
        </Fragment>
      ))}
    </p>
  );
}

/**
 * Review change: a task's page (Tasks, docs/tasks-and-projects.md): any task from the Tasks store (_tasks.ts), the
 * maintenance plan's (with its item, steps, safety note and part) or yours, a reminder or a follow-up. Review change (task
 * page pass): the actions are at the top (Edit, More, then the task's own: its main action as the primary button); a line
 * under the title says what it is (priority, type, who does it, how it repeats, its number and where it came from);
 * Previous and Next go through the list it was opened from; and the page is in tabs: Overview (Schedule, the item, Linked),
 * Steps (ticked off as you go, then Need a part?), Notes & Files and History (filtered: done and skipped, or changes).
 * Mark done returns to where it was opened with ?done=<id>.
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
  const [params] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  const { tasks } = useTasks();
  const [dialog, setDialog] = useState<TaskDialogKind | 'edit' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const origin = taskOrigin(params);
  // Review change: a task opened from a property keeps the property's side menu (Tasks highlighted)
  const propertyMenu = usePropertyMenu({ active: 'plan' });
  const id = t.id;
  const d = findPlanTask(id);
  const steps = useStepsDone(id);

  const checkFirst = /electrical|outlet|gfci|switch|light fixture|thermostat/i.test(`${d?.item ?? t.system} ${t.title}`);
  const doItMyself = () => (checkFirst ? flow.go('C92', `?task=${id}${origin.carry}`) : flow.go('C26', `?task=${id}`));
  // Hire a pro opens a New project filled in from the maintenance plan's task; your own task starts a blank one
  const hirePro = () => (d ? flow.go('C13', `?task=${id}${origin.carry}`) : flow.go('C13', '?from=plan'));
  // Review change: back to where the task was opened: a property's Tasks tab, or Tasks
  const markDone = () => (params.get('from') === 'property' ? navigate(homeTab('plan', `&done=${id}`)) : flow.go('C11', `?done=${id}`));
  const startCheckUp = () => flow.go('C61', `?task=${id}`);
  const projectLink = t.project ?? t.links.find((l) => l.kind === 'Project');
  const servicePlan = () => flow.go('C69');

  const actions: Action[] = t.off
    ? [{ label: 'Turn on', onClick: () => setDialog('off') }]
    : t.type === 'Follow-up'
      ? [...(projectLink ? [{ label: 'Message the pro', onClick: () => navigate(projectLink.to) }] : []), { label: 'Mark done', onClick: markDone }]
      : t.project
        ? [{ label: 'Open project', onClick: () => navigate(t.project!.to) }, { label: 'Mark done', onClick: markDone }]
        : t.kind === 'Pro'
          ? [{ label: 'Hire a pro', onClick: hirePro }, { label: 'Mark done', onClick: markDone }, { label: 'Do it myself', onClick: doItMyself }]
          : t.kind === 'Check-up'
            ? [{ label: 'Start check-up', onClick: startCheckUp }, { label: 'Mark done', onClick: markDone }, { label: 'Hire a pro', onClick: hirePro }]
            : t.kind === 'DIY'
              ? [{ label: 'Mark done', onClick: markDone }, { label: 'Do it myself', onClick: doItMyself }, { label: 'Hire a pro', onClick: hirePro }]
              : t.type === 'Reminder'
                ? [{ label: 'Mark done', onClick: markDone }]
                : [{ label: 'Mark done', onClick: markDone }, { label: 'Hire a pro', onClick: hirePro }];
  // A repeating upkeep task can go to a pro on a regular schedule
  if (!t.off && t.type === 'Upkeep' && t.repeat && !t.links.some((l) => l.kind === 'Service plan')) actions.push({ label: 'Get a service plan', onClick: servicePlan });
  // The main action is the primary button, the next one beside it; the rest are in More
  const [main, second, ...rest] = actions;

  const menuItems: MenuItem[] = [
    ...(mobile ? [{ label: 'Edit task', icon: 'edit' as IconName, onClick: () => setDialog('edit') }] : []),
    ...rest.map((a) => ({ label: a.label, icon: ACTION_ICON[a.label], onClick: a.onClick })),
    ...(mobile || rest.length ? (['divider'] as MenuItem[]) : []),
    ...(!t.off ? [{ label: 'Snooze…', icon: 'clock' as IconName, onClick: () => setDialog('snooze') }] : []),
    ...(!t.off && t.repeat && t.due ? [{ label: 'Skip this time…', icon: 'schedule' as IconName, onClick: () => setDialog('skip') }] : []),
    { label: 'Change schedule…', icon: 'calendar', onClick: () => setDialog('schedule') },
    { label: 'Link to…', icon: 'link', onClick: () => setDialog('link') },
    ...(!t.off ? (['divider', { label: 'Turn off…', icon: 'close', danger: true, onClick: () => setDialog('off') }] as MenuItem[]) : []),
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
  const pager = at >= 0 && tasks.length > 1 && (
    <nav className="hc-c12-pager" aria-label="Tasks">
      <Button
        variant="tertiary"
        size="small"
        icon="arrow-back"
        aria-label={prev ? `Previous task: ${prev.title}` : 'Previous task'}
        title={prev ? `Previous: ${prev.title}` : undefined}
        disabled={!prev}
        onClick={() => prev && openTask(prev)}
      />
      <span className="hc-small hc-muted" aria-live="polite">
        {at + 1} of {tasks.length}
      </span>
      <Button
        variant="tertiary"
        size="small"
        icon="arrow-back"
        className="hc-c12-pager__next"
        aria-label={next ? `Next task: ${next.title}` : 'Next task'}
        title={next ? `Next: ${next.title}` : undefined}
        disabled={!next}
        onClick={() => next && openTask(next)}
      />
    </nav>
  );

  const card = (extra?: string) => ['hc-c12-card', extra, mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ');

  // Schedule, as a few facts in a grid (was a row each with four buttons); Change opens Change schedule, the rest is in More
  const lastDone = t.history.find((h) => h.what === 'Done');
  const dueValue = t.off
    ? 'Turned off'
    : t.snoozed
      ? `${dayLabel(t.snoozed, true)} · snoozed (was ${dayLabel(t.due!)})`
      : t.due
        ? dayLabel(t.due, true)
        : 'Someday (no due date)';
  const scheduleCard = (
    <Card className={card()} padding="large" gap={3} aria-labelledby="hc-c12-schedule-title">
      <div className="hc-c12-card-head">
        <ExplainedTitle k="task-schedule">
          <h2 id="hc-c12-schedule-title" className="hc-large-bold">
            Schedule
          </h2>
        </ExplainedTitle>
        <Button variant="secondary" size="small" onClick={() => setDialog('schedule')}>
          Change
        </Button>
      </div>
      <dl className="hc-c12-facts">
        <div>
          <dt>Due</dt>
          <dd>{dueValue}</dd>
        </div>
        <div>
          <dt>Repeats</dt>
          <dd>
            {t.repeat ? repeatLong(t.repeat, t.due) : 'Once'}
            {t.repeat && <span className="hc-small hc-muted">{countedLabel(t.repeat)}</span>}
          </dd>
        </div>
        <div>
          <dt>Remind me</dt>
          <dd>{t.remind == null || !t.due ? 'No reminder' : `${remindLabel(t.remind)} · ${dayLabel(addDays(t.snoozed ?? t.due, -t.remind))}`}</dd>
        </div>
        <div>
          <dt>Last done</dt>
          <dd>{lastDone ? `${dayLabel(lastDone.date, true)} · ${lastDone.by === 'You' ? 'by you' : lastDone.by}` : 'Not yet'}</dd>
        </div>
        {/* Priority, changed right here (High, Normal, Low; safety tasks start High) */}
        <div className="hc-c12-facts__wide">
          <dt>Priority</dt>
          <dd>
            <PriorityButtons compact value={t.priority} onChange={(p) => setPriority(fresh, t, p)} />
          </dd>
        </div>
      </dl>
    </Card>
  );

  // The item (maintenance plan tasks): its name, model, time and cost
  const [itemName, ...modelParts] = (d?.item ?? t.system).split(' · ');
  const itemModel = modelParts.join(' · ');
  const itemIcon = homeItems.find((i) => i.name.toLowerCase() === itemName.toLowerCase())?.icon ?? jobIconKind(itemName);
  const savedTask = id.includes('~');
  const modelValue = fresh && !savedTask ? 'Not added' : itemModel;
  const itemCard = d && (
    <Card className={card()} padding="large" gap={3} aria-labelledby="hc-c12-details-title">
      <div className="hc-c12-item-head">
        <span className="hc-c12-item-head__icon" aria-hidden>
          <TaskIcon kind={itemIcon} />
        </span>
        <h2 id="hc-c12-details-title" className="hc-large-bold">
          {itemName}
        </h2>
      </div>
      <dl className="hc-c12-facts">
        {modelValue && (
          <div>
            <dt>{id.startsWith('room-') ? 'Material' : /^[A-Z]/.test(modelValue) ? 'Model' : 'About'}</dt>
            <dd>{modelValue}</dd>
          </div>
        )}
        <div>
          <dt>Time</dt>
          <dd>{d.time}</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{d.cost}</dd>
        </div>
      </dl>
    </Card>
  );

  // Linked: everything this task is linked to, each opening its page; Link to… adds one
  const linkedCard = (
    <Card className={card()} padding="large" gap={3} aria-labelledby="hc-c12-linked-title">
      <div className="hc-c12-card-head">
        <ExplainedTitle k="task-linked">
          <h2 id="hc-c12-linked-title" className="hc-large-bold">
            Linked
          </h2>
        </ExplainedTitle>
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setDialog('link')}>
          Link to…
        </Button>
      </div>
      {t.links.length === 0 ? (
        <p className="hc-medium hc-muted">Not linked to anything yet.</p>
      ) : (
        <ul className="hc-c12-links">
          {t.links.map((l) => (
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
              {l.kind !== 'Appliance' && l !== t.project && (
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
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  // Review change: Steps ticked off as you go (saved for the visit, cleared when it's done), the safety note first; once
  // every step is ticked, Mark done is offered right there
  const total = d?.steps.length ?? 0;
  const ticked = steps.done.filter((i) => i < total).length;
  const allTicked = total > 0 && ticked === total;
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
            Mark done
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

  const notesCard = <NotesAndFiles t={t} fresh={fresh} className={card()} />;
  const historyCard = <HistoryCard t={t} className={card()} />;

  const tabs: PageTab[] = [
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <div className="hc-c12-panel">
          {scheduleCard}
          {itemCard}
          {linkedCard}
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
    { id: 'notes', label: 'Notes & Files', count: t.attachments.length + (t.notes ? 1 : 0), content: <div className="hc-c12-panel">{notesCard}</div> },
    { id: 'history', label: 'History', count: t.history.length, content: <div className="hc-c12-panel">{historyCard}</div> },
  ];

  const pill = <StatusPill label={t.status} tone={t.tone} />;
  // Review change: no explainer under the title (was "task-page")
  const summary = <TaskSummary t={t} />;
  const noteBanner = note && (
    <Banner tone="success" title={note}>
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

  if (mobile) {
    return (
      <MobileShell
        className="hc-c12-host"
        header={{ title: 'Task', action: <MoreMenu items={menuItems} mobile /> }}
        bottom={<BottomActions primaryLabel={main.label} onPrimary={main.onClick} secondaryLabel={second?.label} onSecondary={second?.onClick} />}
      >
        <h1 className="hc-h3">{t.title}</h1>
        <div className="hc-c12-row hc-c12-row--between">
          {pill}
          {pager}
        </div>
        {summary}
        {noteBanner}
        {tabsEl}
        {dialogEl}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={origin.nav} section={origin.nav === 'house' ? propertyMenu.menu : undefined}>
      <div className="hc-c12-web hc-c12-page">
        <div className="hc-c12-crumbs">
          {/* Review change: the breadcrumb ends with the task's number (T-5102); its name is the title below */}
          <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={origin.trail} current={t.ref} />
          {pager}
        </div>
        <div className="hc-c12-top">
          <div className="hc-c12-web__title">
            <h1 className="hc-h2">{t.title}</h1>
            {pill}
          </div>
          {summary}
          {/* The actions, on their own row: Edit and More on the left, the task's own (its main one the primary) on the right */}
          <div className="hc-c12-actionbar">
            <div className="hc-c12-actionbar__group">
              <Button variant="secondary" leadingIcon="edit" onClick={() => setDialog('edit')}>
                Edit
              </Button>
              <MoreMenu items={menuItems} mobile={false} />
            </div>
            <div className="hc-c12-actionbar__group hc-c12-actionbar__group--end">
              {second && (
                <Button variant="secondary" onClick={second.onClick}>
                  {second.label}
                </Button>
              )}
              <Button onClick={main.onClick}>{main.label}</Button>
            </div>
          </div>
        </div>
        {noteBanner}
        {tabsEl}
      </div>
      {dialogEl}
      {origin.nav === 'house' && propertyMenu.panel}
    </WebShell>
  );
}

/** Review change: Notes & Files (was Attachments, with Notes a row in Details): the notes, changed in place, then the files and links */
function NotesAndFiles({ t, fresh, className }: { t: TaskT; fresh: boolean; className: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (draft !== null) box.current?.querySelector('textarea')?.focus();
  }, [draft !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    setNotes(fresh, t, draft ?? '');
    setDraft(null);
  };
  return (
    <Card className={className} padding="large" gap={4} aria-labelledby="hc-c12-notes-title">
      <ExplainedTitle k="task-attachments">
        <h2 id="hc-c12-notes-title" className="hc-large-bold">
          Notes & Files
        </h2>
      </ExplainedTitle>
      <section className="hc-c12-sub" aria-labelledby="hc-c12-notes-sub">
        <div className="hc-c12-sub__head">
          <h3 id="hc-c12-notes-sub" className="hc-medium-semibold">
            Notes
          </h3>
          {draft === null && (
            <Button variant="tertiary" size="small" leadingIcon={t.notes ? 'edit' : 'plus'} onClick={() => setDraft(t.notes ?? '')}>
              {t.notes ? 'Edit Notes' : 'Add Notes'}
            </Button>
          )}
        </div>
        {draft !== null ? (
          <div
            ref={box}
            className="hc-c12-notes-edit"
            onKeyDown={(e) => {
              if (e.key === 'Escape') (e.stopPropagation(), setDraft(null));
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
            }}
          >
            <Input label="Notes" hideLabel type="multiline" rows={4} value={draft} onValueChange={setDraft} placeholder="What to remember next time, like the filter size or who to call" />
            <div className="hc-c12-notes-edit__actions">
              <Button variant="tertiary" size="small" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button size="small" onClick={save}>
                Save Notes
              </Button>
            </div>
          </div>
        ) : t.notes ? (
          <p className="hc-medium hc-c12-notes">{t.notes}</p>
        ) : (
          <p className="hc-medium hc-muted">No notes yet. Add what to remember next time, like the filter size or who to call.</p>
        )}
      </section>
      <section className="hc-c12-sub" aria-labelledby="hc-c12-files-sub">
        <div className="hc-c12-sub__head">
          <h3 id="hc-c12-files-sub" className="hc-medium-semibold">
            Files and Links{t.attachments.length ? ` (${t.attachments.length})` : ''}
          </h3>
        </div>
        <AttachmentsEditor label={null} value={t.attachments} onChange={(list) => setAttachments(fresh, t, list)} />
      </section>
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
