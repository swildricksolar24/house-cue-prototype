import { useState, type ReactNode } from 'react';
import { Explainer, ExplainedTitle } from '../../shells/Explainer';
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
import { findPlanTask } from './_saved-tasks';
import { jobIconKind, TaskIcon } from './_task-icon';
import { taskOrigin } from './_finding-pros';
import { addDays, countedLabel, dayLabel, linkKey, linkLabel, linkType, remindLabel, repeatLong, setAttachments, setPriority, unlinkTask, useTask, type LinkKind } from './_tasks';
import { PriorityButtons, PriorityMark } from './_task-fields';
import { AttachmentsEditor } from './_task-attachments';
import { TaskDialog, type TaskDialogKind } from './_task-dialogs';
import { Card } from '../../../components/Card/Card';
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

/**
 * Review change: a task's page (Tasks, docs/tasks-and-projects.md): any task from the Tasks store (_tasks.ts), the
 * maintenance plan's (with its item, steps, safety note and part) or yours, a reminder or a follow-up. Its number and
 * where it came from; Schedule (due date or Someday, how it repeats, last done) with Snooze, Skip this time, Change
 * schedule and Turn off; Linked (its appliance, project, service plan, documents, budget items) with Link to…; and its
 * History. The main action follows the task: DIY → Mark done, Pro → Hire a pro (C13), Check-up → Start check-up (C61),
 * a follow-up → its project's messages; with a pro already, Open project. Mark done returns to Tasks with ?done=<id>.
 */
function Task() {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  const { task: found } = useTask(params.get('task'));
  const { task: fallback } = useTask('hvac-filter');
  const t = found ?? fallback;
  const [dialog, setDialog] = useState<TaskDialogKind | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const origin = taskOrigin(params);
  if (!t) return null;
  const id = t.id;
  const d = findPlanTask(id);

  const checkFirst = /electrical|outlet|gfci|switch|light fixture|thermostat/i.test(`${d?.item ?? t.system} ${t.title}`);
  const doItMyself = () => (checkFirst ? flow.go('C92', `?task=${id}${origin.carry}`) : flow.go('C26', `?task=${id}`));
  // Hire a pro opens a New project filled in from the maintenance plan's task; your own task starts a blank one
  const hirePro = () => (d ? flow.go('C13', `?task=${id}${origin.carry}`) : flow.go('C13', '?from=plan'));
  const markDone = () => flow.go('C11', `?done=${id}`);
  const startCheckUp = () => flow.go('C61', `?task=${id}`);
  const projectLink = t.project ?? t.links.find((l) => l.kind === 'Project');
  const servicePlan = () => flow.go('C69');

  type Action = { label: string; onClick: () => void };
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
  const [main, ...others] = actions;

  const kindPill = t.kind ? <StatusPill label={t.kind} tone={t.kind === 'Check-up' ? 'success' : 'info'} /> : <StatusPill label={t.type} tone="neutral" />;
  const pills = (
    <>
      <StatusPill label={t.status} tone={t.tone} />
      {kindPill}
    </>
  );
  const meta = (
    <p className="hc-small hc-muted hc-c12-meta">
      {t.ref} · {t.source}
      {t.safety ? ' · Safety task' : ''}
    </p>
  );
  const pageNote = <Explainer k="task-page" />;
  const metaBlock = (
    <div className="hc-explained">
      {meta}
      {pageNote}
    </div>
  );

  // The item card (maintenance plan tasks): the item's name as its title, its model, time and cost
  const [itemName, ...modelParts] = (d?.item ?? t.system).split(' · ');
  const itemModel = modelParts.join(' · ');
  const itemIcon = homeItems.find((i) => i.name.toLowerCase() === itemName.toLowerCase())?.icon ?? jobIconKind(itemName);
  const savedTask = id.includes('~');
  const modelRow =
    fresh && !savedTask ? (
      <DetailRow icon={<TaskIcon kind={itemIcon} />} label="Model" value="Not added" />
    ) : (
      itemModel && <DetailRow icon={<TaskIcon kind={itemIcon} />} label={id.startsWith('room-') ? 'Material' : /^[A-Z]/.test(itemModel) ? 'Model' : 'About'} value={itemModel} />
    );
  const detailsCard = d ? (
    <Card className={['hc-c12-card hc-c12-card--rows', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-details-title">
      <h2 id="hc-c12-details-title" className="hc-large-bold">
        {itemName}
      </h2>
      {modelRow}
      <DetailRow icon={<Icon name="clock" size={20} />} label="Time" value={d.time} />
      <DetailRow icon={<Icon name="dollar-sign" size={20} />} label="Cost" value={d.cost} className="hc-c12-last-row" />
    </Card>
  ) : (
    <Card className={['hc-c12-card hc-c12-card--rows', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-details-title">
      <h2 id="hc-c12-details-title" className="hc-large-bold">
        Details
      </h2>
      <DetailRow icon={<Icon name="tasks" size={20} />} label="Type" value={t.type} />
      {t.system && <DetailRow icon={<TaskIcon kind={t.icon} />} label="For" value={t.system} />}
      <DetailRow icon={<Icon name="information" size={20} />} label="Notes" value={t.notes ?? 'None'} className="hc-c12-last-row" />
    </Card>
  );

  // Schedule: when it's due, how it repeats, when it was last done, and the buttons that change them
  const lastDone = t.history.find((h) => h.what === 'Done');
  const dueValue = t.snoozed
    ? `${dayLabel(t.snoozed, true)} · snoozed (was ${dayLabel(t.due!)})`
    : t.due
      ? dayLabel(t.due, true)
      : 'Someday (no due date)';
  const scheduleCard = (
    <Card className={['hc-c12-card hc-c12-card--rows', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-schedule-title">
      <ExplainedTitle k="task-schedule">
        <h2 id="hc-c12-schedule-title" className="hc-large-bold">
          Schedule
        </h2>
      </ExplainedTitle>
      <DetailRow icon={<Icon name="calendar" size={20} />} label="Due" value={t.off ? 'Turned off' : dueValue} />
      {/* Review change: Priority, changed right here (High, Normal, Low; safety tasks start High) */}
      <DetailRow icon={<PriorityMark priority={t.priority} large />} label="Priority" value={<PriorityButtons compact value={t.priority} onChange={(p) => setPriority(fresh, t, p)} />} />
      <DetailRow icon={<Icon name="schedule" size={20} />} label="Repeats" value={t.repeat ? `${repeatLong(t.repeat, t.due)} · ${countedLabel(t.repeat).toLowerCase()}` : 'Once'} />
      {/* Review change: Remind Me (set in Add Task and Change Schedule) */}
      <DetailRow
        icon={<Icon name="notification" size={20} />}
        label="Remind me"
        value={t.remind == null || !t.due ? 'No reminder' : `${remindLabel(t.remind)} · ${dayLabel(addDays(t.snoozed ?? t.due, -t.remind), true)}`}
      />
      <DetailRow
        icon={<Icon name="check" size={20} />}
        label="Last done"
        value={lastDone ? `${dayLabel(lastDone.date, true)} · ${lastDone.by === 'You' ? 'by you' : lastDone.by}` : 'Not yet'}
        className="hc-c12-last-row"
      />
      <div className="hc-c12-schedule-actions">
        {!t.off && (
          <Button variant="secondary" size="small" onClick={() => setDialog('snooze')}>
            Snooze
          </Button>
        )}
        {!t.off && t.repeat && t.due && (
          <Button variant="secondary" size="small" onClick={() => setDialog('skip')}>
            Skip this time
          </Button>
        )}
        <Button variant="secondary" size="small" onClick={() => setDialog('schedule')}>
          Change schedule
        </Button>
        {!t.off && (
          <Button variant="tertiary" size="small" onClick={() => setDialog('off')}>
            Turn off
          </Button>
        )}
      </div>
    </Card>
  );

  // Review change: Attachments: the task's files, photos and web links (added in Add Task or here), each with Replace and
  // Remove; a link opens in a new tab
  const attachmentsCard = (
    <Card className={['hc-c12-card', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-attach-title">
      <ExplainedTitle k="task-attachments">
        <h2 id="hc-c12-attach-title" className="hc-large-bold">
          Attachments{t.attachments.length ? ` (${t.attachments.length})` : ''}
        </h2>
      </ExplainedTitle>
      <AttachmentsEditor label={null} value={t.attachments} onChange={(list) => setAttachments(fresh, t, list)} />
    </Card>
  );

  // Linked: everything this task is linked to, each opening its page; Link to… adds one
  const linkedCard = (
    <Card className={['hc-c12-card', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-linked-title">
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
                <button type="button" className="hc-c12-link__remove hc-focus-ring" aria-label={`Unlink ${l.title}`} title="Unlink" onClick={() => {
                  unlinkTask(fresh, id, l);
                  setNote(`Unlinked ${linkLabel(l)}.`);
                }}>
                  <Icon name="close" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  const historyCard = (
    <Card className={['hc-c12-card', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-history-title">
      <ExplainedTitle k="task-history">
        <h2 id="hc-c12-history-title" className="hc-large-bold">
          History
        </h2>
      </ExplainedTitle>
      {t.history.length === 0 ? (
        <p className="hc-medium hc-muted">Nothing yet. Each time it’s done, skipped or snoozed shows here.</p>
      ) : (
        <ul className="hc-c12-history">
          {t.history.map((h, i) => (
            <li key={`${h.date}-${h.what}-${i}`}>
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
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  const partCard =
    d?.part && (
      <Card className={['hc-c12-card hc-c12-card--part', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3}>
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
  const stepsCard = d && (
    <Card className={['hc-c12-card hc-c12-steps', mobile && 'hc-c12-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={3} aria-labelledby="hc-c12-steps-title">
      <ExplainedTitle k="task-steps">
        <h2 id="hc-c12-steps-title" className="hc-large-bold">
          Steps
        </h2>
      </ExplainedTitle>
      <ol className="hc-c12-steps__list">
        {d.steps.map((s) => (
          <li key={s} className="hc-medium">
            {s}
          </li>
        ))}
      </ol>
      <Banner tone="warning" title="Safety first">
        {d.safety}
      </Banner>
    </Card>
  );
  const noteBanner = note && (
    <Banner tone="success" title={note}>
      {' '}
    </Banner>
  );
  const dialogEl = dialog && (
    <TaskDialog
      kind={dialog}
      task={t}
      fresh={fresh}
      onDone={(m) => {
        setDialog(null);
        setNote(m);
      }}
      onCancel={() => setDialog(null)}
    />
  );

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Task' }} bottom={<BottomActions primaryLabel={main.label} onPrimary={main.onClick} />}>
        <h1 className="hc-h3">{t.title}</h1>
        <div className="hc-c12-row">{pills}</div>
        {metaBlock}
        {noteBanner}
        {detailsCard}
        {scheduleCard}
        {linkedCard}
        {attachmentsCard}
        {stepsCard}
        {partCard}
        {historyCard}
        {others.length > 0 && (
          <div className="hc-c12-pair">
            {others.map((a) => (
              <Button key={a.label} variant="secondary" onClick={a.onClick}>
                {a.label}
              </Button>
            ))}
          </div>
        )}
        {dialogEl}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={origin.nav}>
      <div className="hc-c12-web">
        <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={origin.trail} current={t.title} />
        <div className="hc-c12-web__title">
          <h1 className="hc-h2">{t.title}</h1>
          {pills}
        </div>
        {metaBlock}
        {noteBanner}
        <div className="hc-c12-web__cols">
          <div className="hc-c12-web__main">
            {detailsCard}
            {attachmentsCard}
            {stepsCard}
            {partCard}
            {historyCard}
            <div className="hc-c12-web__actions">
              {others.map((a) => (
                <Button key={a.label} variant="secondary" onClick={a.onClick}>
                  {a.label}
                </Button>
              ))}
              <Button onClick={main.onClick}>{main.label}</Button>
            </div>
          </div>
          <aside className="hc-c12-web__side">
            {scheduleCard}
            {linkedCard}
          </aside>
        </div>
      </div>
      {dialogEl}
    </WebShell>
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
