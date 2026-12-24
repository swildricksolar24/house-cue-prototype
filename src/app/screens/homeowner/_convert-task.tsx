import { useNavigate } from 'react-router-dom';
import { useFlow } from '../../prototype/flow';
import { getOwnerJobs } from '../../prototype/ownerJobs';
import { AddProjectDialog, type FromTask } from './_add-project-dialog';
import { homeItemsFor } from './_items';
import { ownerJobHref } from './_owner-jobs';
import { linkLabel, taskSteps, type Task } from './_tasks';

/**
 * Review change: a task becomes work for a vendor, from its page (C12) or its flyout (_task-flyout.tsx): Request Quotes
 * when you want prices first, Convert to Project when you know who's doing it. Both start with what the task says.
 * `carry` is where the task was opened from (taskOrigin), so the next page knows too.
 */
const startedDraft = (id: string) => getOwnerJobs().find((j) => j.task === id && j.stage === 'draft');

function jobFromTask(t: Task, fresh: boolean, carry: string): FromTask['job'] {
  const item = homeItemsFor(fresh).find((i) => i.name.toLowerCase() === (t.system || '').toLowerCase());
  const steps = taskSteps(fresh, t.id);
  // Every link but the task's own appliance
  const others = t.links.filter((l) => !(l.kind === 'Appliance' && !!t.system && l.title.toLowerCase() === t.system.toLowerCase()));
  const description = [steps.length > 0 && `Steps:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`, t.notes, others.length > 0 && `Linked: ${others.map(linkLabel).join('; ')}`].filter(Boolean).join('\n\n');
  return { title: t.title, item: t.system, icon: t.icon, description, room: item?.where ?? '', roomItem: item?.id ?? '', task: t.id, base: `task=${t.id}${carry}`, needBy: t.due ?? '', home: [], urgency: 0, quoteWindow: 0, stage: 'draft' };
}

/** Opens Request Quotes filled in from the task; a draft already started for it opens again */
export function useQuotesFromTask() {
  const flow = useFlow();
  return (id: string, carry: string) => {
    const started = startedDraft(id);
    flow.go('C13', `?task=${id}${carry}${started ? `&job=${started.id}` : ''}`);
  };
}

export function ConvertTaskDialog({ t, fresh, carry, onCancel }: { t: Task; fresh: boolean; carry: string; onCancel: () => void }) {
  const navigate = useNavigate();
  const requestQuotes = useQuotesFromTask();
  return (
    <AddProjectDialog
      task={{ job: startedDraft(t.id) ?? jobFromTask(t, fresh, carry), edit: { priority: t.priority, extras: t.attachments.length ? JSON.stringify({ notes: '', attachments: t.attachments }) : undefined } }}
      onAdded={(job) => navigate(`${ownerJobHref(getOwnerJobs().find((j) => j.id === job)!, 'plan')}&booked=1`)}
      onQuotes={() => (onCancel(), requestQuotes(t.id, carry))}
      onCancel={onCancel}
    />
  );
}
