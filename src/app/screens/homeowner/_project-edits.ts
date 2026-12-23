import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { HomeTimes } from '../../prototype/availability';
import type { OwnerJob } from '../../prototype/ownerJobs';
import type { TaskPriority } from './_tasks';

/**
 * Review change (Edit Project): what the homeowner changed on a project with Edit (the project page's About this
 * project card), on top of the sample project, by its id. Kept for the visit (sessionStorage).
 */
export type ProjectEdit = {
  title?: string;
  category?: string;
  priority?: TaskPriority;
  /** Needed by, YYYY-MM-DD ('' for no date) */
  needBy?: string;
  /** A quote request's budget, in your own words: "Up to $300" */
  budget?: string;
  /** The room or appliance it's about */
  room?: string;
  description?: string;
  /** When you're home (prototype/availability.ts) */
  homeTimes?: HomeTimes | null;
  /** Notes and attachments, as the task form keeps them (readExtras) */
  extras?: string;
  /** Edit Request on a sample quote: the rest of the form (one you made keeps these on its own saved request) */
  request?: Partial<Pick<OwnerJob, 'kinds' | 'priorities' | 'links' | 'visitNotes' | 'photos' | 'video' | 'sound' | 'agent' | 'quoteWindow' | 'quoteWithin'>>;
};

const KEY = 'hc-project-edits';
const signal = createSignal();
const all = () => loadJson<Record<string, ProjectEdit>>('session', KEY, {});

export const getProjectEdit = (id: string): ProjectEdit | undefined => all()[id];
export function saveProjectEdit(id: string, edit: ProjectEdit) {
  saveJson('session', KEY, { ...all(), [id]: edit });
  signal.emit();
}
/** Every project's edits; re-renders when one is saved */
export function useProjectEdits(): Record<string, ProjectEdit> {
  signal.useChanges();
  return all();
}
/** A list row with its edited name */
export const withEditedTitle = <T extends { id: string; title: string }>(j: T, edits: Record<string, ProjectEdit>): T => (edits[j.id]?.title ? { ...j, title: edits[j.id].title! } : j);
