import { screenPath } from '../../prototype/journeys';
import { getOwnerJob } from '../../prototype/ownerJobs';
import { FormDialog } from '../../shells/EditDialog';
import { homeItemsFor } from './_items';
import type { Project } from './_project-data';
import { setProjectState, withLog, withUpdate } from './_project-state';
import { readExtras } from './_task-attachments';
import { AddTaskDialog } from './_task-dialogs';
import { refNumber, useTasks, type TaskLink } from './_tasks';

/**
 * Review change (projects always have a pro): Convert to Task, a project's Actions, for when you'll do the work yourself
 * (the other way is Convert to Project, _convert-task.tsx). The pro's visit is cancelled and the project closes. It opens
 * Add Task filled in from the project; a project that came from a task still on your list goes back to that task instead,
 * so there aren't two. Either way the task and the project stay linked.
 */

/** Until the pro starts; also after the visit was cancelled */
export const canBecomeTask = (p: Project) => !p.mine.toTask && (!!p.mine.cancelled || (!p.closed && p.phase === 2 && !p.mine.work?.way));

/** What happens to the pro and the money */
const ending = (p: Project) =>
  p.mine.cancelled
    ? ''
    : p.outside || !p.visit
      ? `The project closes. Let ${p.pro?.name ?? 'your vendor'} know yourself${p.visit ? '' : ' if you’ve agreed a time'}.`
      : `${p.pro?.name ?? 'The pro'}’s visit is cancelled${p.money.held ? ' and the hold on your card is released' : ''}. Free up to 24 hours before.`;

export function ConvertProjectDialog({ p, fresh, onDone, onCancel }: { p: Project; fresh: boolean; onDone: (ref: string) => void; onCancel: () => void }) {
  const { all } = useTasks();
  const source = all.find((t) => t.id === getOwnerJob(p.id)?.task && !t.done);
  const close = (task: string) => {
    const ref = refNumber('T', task);
    setProjectState(p.id, (s) => withLog(withUpdate({ ...s, cancelled: true, late: undefined, toTask: task }, { by: 'you', title: `Converted to task ${ref}`, detail: 'You’re doing it yourself' }), 'You converted the project to a task', ref));
    onDone(ref);
  };
  if (source)
    return (
      <FormDialog
        title="Convert to Task"
        description={`This came from ${source.ref} · ${source.title}, which is still on your list. It’s yours to do again. ${ending(p)}`}
        fields={[]}
        values={{}}
        submitLabel="Convert to Task"
        onSave={() => close(source.id)}
        onCancel={onCancel}
      />
    );
  // "Kitchen · disposal" is about the Garbage Disposal, "Bedroom · AC" the AC / Heat Pump
  const places = p.room.split(' · ').map((x) => x.trim().toLowerCase()).filter((x) => x && x !== '—');
  const system = homeItemsFor(fresh).find((i) => places.some((x) => i.name.toLowerCase().split(' / ').some((n) => n === x || n.endsWith(` ${x}`))))?.name;
  const extras = readExtras(p.extras);
  const link: TaskLink = { kind: 'Project', id: p.id, ref: p.ref, title: p.title, detail: [p.pro?.name, 'Cancelled'].filter(Boolean).join(' · '), to: `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(p.id)}&from=jobs` };
  return (
    <AddTaskDialog
      fresh={fresh}
      system={system}
      project={{
        title: p.title,
        due: p.needBy ?? '',
        priority: p.priority,
        notes: [p.description !== p.title && p.description, extras.notes].filter(Boolean).join('\n\n'),
        attachments: extras.attachments,
        link,
        note: ending(p),
      }}
      onSaved={close}
      onCancel={onCancel}
    />
  );
}
