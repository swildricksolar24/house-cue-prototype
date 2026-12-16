import { planTaskDetails, type HomeItem, type PlanTaskDetail } from '../../data/sample';
import { CARE_ALIASES, CARE_LIBRARY } from './_care-library';
import { loadAddedItems } from './_items';
import { materialTasks } from './_material-tasks';

/**
 * Review change: care tasks for the items saved on Add an item (_items.ts), so they're on Plan (C11), their item's Tasks
 * tab (C23) and open as tasks (C12, and from there the DIY coach, Hire a pro and the safety check). Each saved item gets
 * the Care Library tasks of its kind (the sample plan's tasks for the same item, e.g. Clean dishwasher filter for a
 * dishwasher) with its own brand and model; a kind with none gets a yearly "Check over the <item>". Not a screen.
 */
export type SavedTask = { id: string; item: HomeItem; detail: PlanTaskDetail; month: string; day: number };

const MONTHS: Record<string, string> = {
  Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June',
  Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
};

const label = (i: HomeItem) => (i.model === 'Not added' ? i.name : `${i.name} · ${i.model}`);

/** A generic yearly check for a kind the Care Library has no task for */
const checkOver = (i: HomeItem): PlanTaskDetail => ({
  title: `Check over the ${i.name.toLowerCase()}`,
  camera: i.name.toLowerCase(),
  kind: 'DIY',
  item: label(i),
  due: 'Jan 15 · every 12 months',
  time: 'About 10 minutes',
  cost: 'Free',
  steps: [
    'Look it over for leaks, rust, cracks or loose parts.',
    'Run it and listen for new noises or smells.',
    'Wipe off the dust and clear anything stored against it.',
    'Tell your agent about anything that looks off.',
  ],
  safety: 'Turn it off and unplug it (or switch off its breaker) before you touch anything inside it.',
});

function tasksFor(i: HomeItem): SavedTask[] {
  // The sample plan's tasks for this kind (under its plan name, e.g. "Smoke alarms" for a Smoke / CO alarm), else the
  // Care Library's (_care-library.ts), else the general check
  // Review change: names are matched without regard to case (appliance names are in Title Case now; items saved before keep theirs)
  const key = (n: string) => n.toLowerCase();
  const alias = Object.entries(CARE_ALIASES).find(([k]) => key(k) === key(i.name))?.[1];
  const planName = alias ?? i.name;
  const kinds = Object.entries(planTaskDetails).filter(([, d]) => key(d.item.split(' · ')[0]) === key(planName));
  const library = Object.entries(CARE_LIBRARY).find(([k]) => key(k) === key(i.name))?.[1] ?? [];
  const details: [string, PlanTaskDetail][] = library.length && !kinds.length
    ? library.map(({ id, ...d }): [string, PlanTaskDetail] => [id, { ...d, item: label(i) }])
    : kinds.length
    ? kinds.map(([id, d]) => {
        // A newly added item isn't overdue: its first one is due mid-December
        const due = d.overdue ? `Dec 15 · ${d.due.split(' · ').slice(1).join(' · ')}` : d.due;
        return [id, { ...d, item: label(i), due, overdue: false }];
      })
    : [['check', checkOver(i)]];
  return details.map(([base, detail]) => {
    const [mon, day] = detail.due.split(' · ')[0].split(' ');
    return { id: `${i.id}~${base}`, item: i, detail, month: MONTHS[mon] ?? 'January', day: Number(day) || 15 };
  });
}

/** The saved items' tasks for this homeowner (the new homeowner or the sample homeowner) */
export const savedItemTasks = (fresh: boolean): SavedTask[] => loadAddedItems(fresh).flatMap(tasksFor);

/** A task by id: the sample plan's, else a saved item's, else a room's material upkeep (_material-tasks.ts; either homeowner's) */
export const findPlanTask = (id: string | null | undefined): PlanTaskDetail | undefined => {
  if (!id) return undefined;
  if (planTaskDetails[id]) return planTaskDetails[id];
  return (
    [...savedItemTasks(true), ...savedItemTasks(false)].find((t) => t.id === id)?.detail ??
    [...materialTasks(true), ...materialTasks(false)].find((t) => t.id === id)?.detail
  );
};

/**
 * The Plan task (its planTaskDetails id) for one of an item's tasks: the same title, or the same item and last word
 * ("Clean condenser coils" → Clean AC condenser coils). None for a booked pro visit.
 */
export function planTaskId(itemName: string, title: string) {
  const entries = Object.entries(planTaskDetails);
  const exact = entries.find(([, d]) => d.title === title);
  if (exact) return exact[0];
  const last = title.split(' ').pop()!.toLowerCase();
  return entries.find(([, d]) => d.item.split(' · ')[0] === itemName && d.title.toLowerCase().endsWith(last))?.[0];
}
