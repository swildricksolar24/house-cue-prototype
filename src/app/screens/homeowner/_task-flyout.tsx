import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Flyout } from '../../shells/Flyout';
import { ConvertTaskDialog } from './_convert-task';
import { Fact, GlanceCard, GlanceHead, type GlanceNav } from './_glance';
import { findPlanTask } from './_saved-tasks';
import { asksCost, CostDialog, TaskDialog, TaskTile } from './_task-dialogs';
import { PriorityMark } from './_task-fields';
import { msgDay, useFollowUp } from './_task-kinds';
import { alertsLabel, completeTask, dayLabel, dueSoonText, linkKey, linkPlace, linkType, money, reopenTask, repeatLabel, shownDue, taskSteps, typeLabel, useStepsDone, useTask, useTasks, type Task } from './_tasks';

/**
 * Review change: a task at a glance, in a flyout over the list it's on (shells/Flyout.tsx): when it's due, what you'd do
 * with it most (Mark Done, Snooze, Convert to Project), its steps and subtasks to tick off, then the facts, links and
 * notes. No tabs: Visit Full Page goes to its page (C12), where everything can be changed. A subtask opens in its place,
 * with a way back.
 */
type Props = { id: string; nav: GlanceNav; /** Where it was opened from, for the pages after it (taskOrigin): "&from=property" */ carry: string; /** Another task in its place: a subtask, or back to its parent */ onOpen: (id: string) => void; onPage: (id: string) => void; onClose: () => void };

export function TaskFlyout(props: Props) {
  const { task, fresh } = useTask(props.id);
  return task ? <Glance {...props} t={task} fresh={fresh} /> : null;
}

function Glance({ t, fresh, nav, carry, onOpen, onPage, onClose }: Props & { t: Task; fresh: boolean }) {
  const navigate = useNavigate();
  const { all } = useTasks();
  const [dialog, setDialog] = useState<null | 'snooze' | 'cost' | 'convert'>(null);
  /** What just happened, on which task: moving on leaves it behind */
  const [note, setNote] = useState<{ on: string; text: string; done?: boolean } | null>(null);
  const plan = findPlanTask(t.id);
  const steps = taskSteps(fresh, t.id);
  const ticks = useStepsDone(t.id);
  const kids = t.subtasks.flatMap((k) => all.find((x) => x.id === k) ?? []);
  const parent = t.parent ? all.find((x) => x.id === t.parent) : undefined;
  const isTask = t.type !== 'Follow-up' && t.type !== 'Reminder';
  const fu = useFollowUp(t, fresh);
  const due = shownDue(t);
  const soon = dueSoonText(t);
  const say = (text: string, done?: boolean) => (setDialog(null), setNote({ on: t.id, text, done }));

  const finish = (cost?: number) => (completeTask(fresh, t, undefined, cost), say(`Marked done: ${t.title}`, true));
  const markDone = () => (asksCost(t) ? setDialog('cost') : finish());
  // As on its page: a subtask with an amount opens, to ask what it cost
  const toggleKid = (k: Task) => (k.done ? reopenTask(fresh, k) : asksCost(k) || k.subtasksOpen ? onOpen(k.id) : completeTask(fresh, k));
  const links = [...(t.project && !t.links.some((l) => linkKey(l) === linkKey(t.project!)) ? [t.project] : []), ...t.links];
  const notice = note?.on === t.id && (
    <Banner tone="success" title={note.text} onClose={() => setNote(null)}>
      {note.done ? (t.done ? 'It’s off your list.' : t.due ? `The next one is due ${dayLabel(t.due, true)}.` : null) : null}
    </Banner>
  );

  return (
    <>
      <Flyout
        label={`${t.title}, task at a glance`}
        title={typeLabel(t.type)}
        {...nav}
        back={parent && { to: 'Main Task', onClick: () => onOpen(parent.id) }}
        notice={notice}
        footer={
          <Button variant="secondary" onClick={() => onPage(t.id)}>
            Visit Full Page
          </Button>
        }
        onClose={onClose}
      >
        <GlanceHead icon={<TaskTile task={t} className="hc-apf-icon hc-apf-icon--small" />} title={t.title} line={[t.ref, t.system].filter(Boolean).join(' · ')}>
          <StatusPill label={t.done ? 'Done' : t.status} tone={t.done ? 'success' : t.tone} />
          {!t.done && soon && <span className={`hc-small ${soon.late ? 'hc-apf-late' : 'hc-muted'}`}>{soon.text}</span>}
        </GlanceHead>

        {t.done ? (
          <div className="hc-apf-actions">
            <Button variant="secondary" size="small" onClick={() => (reopenTask(fresh, t), setNote(null))}>
              Open It Again
            </Button>
          </div>
        ) : (
          !t.off && (
            <div>
              <div className="hc-apf-actions">
                <Button leadingIcon="check" disabled={t.subtasksOpen > 0} onClick={markDone}>
                  Mark Done
                </Button>
                <Button variant="secondary" leadingIcon="clock" aria-haspopup="dialog" onClick={() => setDialog('snooze')}>
                  Snooze
                </Button>
                {isTask && !t.project && (
                  <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog('convert')}>
                    Convert to Project
                  </Button>
                )}
              </div>
              {t.subtasksOpen > 0 && <p className="hc-small hc-muted hc-apf-why">{t.subtasksOpen === 1 ? '1 subtask is' : `${t.subtasksOpen} subtasks are`} still open. Finish {t.subtasksOpen === 1 ? 'it' : 'them'} to mark this done.</p>}
            </div>
          )
        )}

        {kids.length > 0 && (
          <GlanceCard title={`Subtasks · ${kids.length - t.subtasksOpen} of ${kids.length} Done`}>
            <ul className="hc-apf-list">
              {kids.map((k) => (
                <li key={k.id} className="hc-apf-check">
                  <Checkbox hideLabel label={`${k.title}, done`} checked={k.done} onChange={() => toggleKid(k)} />
                  <button type="button" className="hc-apf-row hc-focus-ring" onClick={() => onOpen(k.id)}>
                    <span className="hc-apf-check__text">
                      <span className="hc-medium-semibold">{k.title}</span>
                      <span className="hc-small hc-muted">{k.done ? 'Done' : shownDue(k) ? `Due ${dayLabel(shownDue(k)!)}` : 'Someday'}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </GlanceCard>
        )}

        {steps.length > 0 && (
          <GlanceCard title={`Steps · ${ticks.done.filter((i) => i < steps.length).length} of ${steps.length} Done`}>
            {plan?.safety && (
              <p className="hc-small hc-apf-line hc-apf-line--warn">
                <Icon name="warning" size={16} /> <span>{plan.safety}</span>
              </p>
            )}
            <ol className="hc-apf-steps">
              {steps.map((s, i) => (
                <li key={`${i}${s}`}>
                  <Checkbox label={s} checked={ticks.done.includes(i)} disabled={t.done} onChange={() => ticks.toggle(i)} />
                </li>
              ))}
            </ol>
          </GlanceCard>
        )}

        <GlanceCard title="Overview">
          <dl className="hc-apf-facts">
            {t.type === 'Follow-up' && (
              <>
                <Fact label="Waiting On" value={[t.waitingOn ?? 'Not set', fu.pro && `from ${fu.pro}`].filter(Boolean).join(' ')} />
                <Fact label="Last Reply" value={fu.lastFromPro ? dayLabel(msgDay(fu.lastFromPro), true) : 'No reply yet'} />
              </>
            )}
            {t.type === 'Reminder' && t.about && <Fact label="About" value={t.about} />}
            <Fact label={t.type === 'Follow-up' ? 'Follow Up On' : 'Due Date'} value={t.off ? 'Turned off' : due ? dayLabel(due, true) : 'Someday'} sub={t.snoozed && t.due && !t.off ? `Snoozed from ${dayLabel(t.due)}` : undefined} />
            <Fact
              label="Priority"
              value={
                <span className="hc-apf-priority">
                  <PriorityMark priority={t.priority} decorative /> {t.priority}
                </span>
              }
            />
            {(isTask || t.repeat) && !t.parent && <Fact label="Repeats" value={t.repeat ? repeatLabel(t.repeat) : 'Doesn’t repeat'} />}
            {t.due && !!t.alerts?.length && <Fact label="Reminder" value={alertsLabel(t.alerts)} />}
            {t.assignee && <Fact label="Who Does It" value={t.assignee} />}
            {t.amount != null ? <Fact label="Expected Cost" value={money(t.amount)} /> : plan?.cost && <Fact label="Usual Cost" value={plan.cost} />}
            {plan?.time && <Fact label="Time It Takes" value={plan.time} />}
            {plan?.part && <Fact label="Part Needed" value={plan.part.name} />}
            {t.notes && <Fact wide label="Notes" value={t.notes} />}
          </dl>
        </GlanceCard>

        {links.length > 0 && (
          <GlanceCard title="Linked To">
            <ul className="hc-apf-list">
              {links.map((l) => (
                <li key={linkKey(l)}>
                  <button type="button" className="hc-apf-row hc-focus-ring" onClick={() => (l.kind === 'Task' ? onOpen(l.id) : navigate(l.to))}>
                    <Icon name="link" size={20} />
                    <span>
                      <span className="hc-medium-semibold">{l.title}</span>
                      <span className="hc-small hc-muted">{[linkType(l), l.ref, linkPlace(l)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </GlanceCard>
        )}
      </Flyout>
      {/* Beside the flyout, not in it: its arrow keys and Esc stay out of the pop-ups */}
      {dialog === 'snooze' && <TaskDialog kind="snooze" task={t} fresh={fresh} onDone={(m) => say(m)} onCancel={() => setDialog(null)} />}
      {dialog === 'cost' && <CostDialog task={t} onSave={finish} onCancel={() => setDialog(null)} />}
      {dialog === 'convert' && <ConvertTaskDialog t={t} fresh={fresh} carry={carry} onCancel={() => setDialog(null)} />}
    </>
  );
}
