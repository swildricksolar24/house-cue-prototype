import { Fragment, useState } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { makeDetails } from './_form-details';
import { LinksField, linksOf } from './_job-fields';
import { getProjectEdit, saveProjectEdit, type ProjectEdit } from './_project-edits';
import { NotesAndAttachments, readExtras } from './_task-attachments';
import { DueChips, PriorityButtons, PriorityMark, TitleField } from './_task-fields';
import { linkChoices } from './_task-link-picker';
import { writeLinks } from './_task-smart';
import { dayLabel, iconForSystem, linkKey, useLinkables, WEEKDAYS_SHORT, type TaskLink, type TaskPriority } from './_tasks';
import { HomeTimesField, readHomeTimes, sentHomeTimes, writeHomeTimes } from './_home-times';
import type { HomeTimes } from '../../prototype/availability';
import { useKindChips } from './_kind-chips';
import { OTHER_KIND, WORK_KINDS } from './_work-kinds';

/**
 * Review change (Edit Project): the project page's Edit, laid out like Add Task: the name as a headline, then Category,
 * Priority and Needed By as small chips (always showing), what it's linked to (the same field as Add Project; it
 * was one Room or Appliance), then "Add Details (optional)": Details, When You're Home and Notes & Files, each opening in
 * place with Remove.
 */
export const PROJECT_CATEGORIES = WORK_KINDS;

/** "$1,250" as a number */
const toNumber = (s: string) => Number(s.replace(/[$,\s]/g, ''));

type Detail = 'description' | 'home' | 'extras';
const details = makeDetails<Detail>([
  { key: 'description', label: 'Details', cleared: '' },
  { key: 'home', label: 'When You’re Home', cleared: '' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
const { isOpen, Block } = details;

/** One kind of work. Other asks for it in your own words */
export function CategoryChips({ value, onChange, options, label = 'Category', error }: { value: string; onChange: (v: string) => void; options: string[]; label?: string; error?: string }) {
  const [own, setOwn] = useState(value === OTHER_KIND);
  const { shown, keep, more } = useKindChips(options, [own ? OTHER_KIND : value]);
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">{label}</span>
      <ChipGroup role="radiogroup" aria-label={label} aria-invalid={!!error || undefined} tabIndex={error ? -1 : undefined} className="hc-task-chips">
        {shown.map((c) => {
          const other = c === OTHER_KIND;
          const picked = other ? own : !own && value === c;
          return (
            <Chip key={c} size="small" role="radio" aria-checked={picked} selected={picked} onClick={() => (keep(c), (!other || !own) && (setOwn(other), onChange(c)))}>
              {c}
            </Chip>
          );
        })}
        {more}
      </ChipGroup>
      {own && <Input label="Kind of Work" placeholder="e.g. Chimney sweep" autoFocus value={value === OTHER_KIND ? '' : value} onValueChange={(x) => onChange(x.trimStart() || OTHER_KIND)} />}
      {error && (
        <p className="hc-small hc-task-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function summary(v: Record<string, string>) {
  const p = (v.priority || 'Normal') as TaskPriority;
  const x = readExtras(v.extras);
  const n = x.attachments.length;
  const items = [
    v.category,
    v.needBy ? `Completed by ${WEEKDAYS_SHORT[new Date(`${v.needBy}T12:00`).getDay()]}, ${dayLabel(v.needBy)}` : 'No date',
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

export type ProjectStart = { title: string; category: string; priority: TaskPriority; needBy: string; room: string; links: TaskLink[]; description: string; homeTimes?: HomeTimes; extras: string };

export function EditProjectDialog({ id, start, fresh, price, onDone, onCancel }: { id: string; start: ProjectStart; fresh: boolean; /** Added with a vendor you'd picked (Add Project): its agreed price can be set or changed */ price?: { value: string; onChange: (n: number | undefined) => void }; onDone: (message: string) => void; onCancel: () => void }) {
  const categories = PROJECT_CATEGORIES.includes(start.category) || !start.category ? PROJECT_CATEGORIES : [...PROJECT_CATEGORIES, start.category];
  const linkOptions = linkChoices(useLinkables(), start.links, id);
  const values = {
    title: start.title,
    category: start.category,
    priority: start.priority,
    needBy: start.needBy,
    price: price?.value ?? '',
    links: writeLinks(start.links.map(linkKey)),
    description: start.description,
    home: writeHomeTimes(start.homeTimes),
    extras: start.extras,
  };
  const x = readExtras(values.extras);
  const more = details.used({ description: !!values.description.trim(), home: !!values.home, extras: !!x.notes.trim() || x.attachments.length > 0 });
  const open = (k: Detail) => (v: Record<string, string>) => isOpen(v, k);
  const fields: FormDialogField[] = [
    { key: 'title', label: 'Project Name', field: { kind: 'custom', render: (value, onChange, _v, error) => <TitleField value={value} onChange={onChange} error={error} name="Project Name" placeholder="e.g. Fix the patio door" missing="Enter a name for the project." /> } },
    { key: 'category', label: 'Category', field: { kind: 'custom', render: (value, onChange) => <CategoryChips value={value} onChange={onChange} options={categories} /> } },
    { key: 'priority', label: 'Priority', field: { kind: 'custom', render: (value, onChange) => <PriorityButtons value={value} onChange={onChange} chips /> } },
    { key: 'needBy', label: 'Want Project Completed By', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Want Project Completed By" /> } },
    ...(price ? [{ key: 'price', label: 'Agreed Price', optional: true, validate: (s: string) => (toNumber(s) > 0 ? undefined : 'Enter an amount, like 250.'), field: { kind: 'text', placeholder: 'e.g. $250' } } as FormDialogField] : []),
    { key: 'links', label: 'Linked To', optional: true, field: { kind: 'custom', render: (value, onChange, v) => <LinksField label="Linked To" value={value} onChange={onChange} options={linkOptions} words={`${v.title} ${v.description}`} /> } },
    {
      key: 'description',
      label: 'Details',
      optional: true,
      showIf: open('description'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="description" values={v} set={set}>
            <Input label="Details" type="multiline" rows={3} placeholder="What’s going on, what you’d like done" value={value} onValueChange={onChange} />
          </Block>
        ),
      },
    },
    { key: 'home', label: 'When You’re Home', optional: true, showIf: open('home'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="home" values={v} set={set}><HomeTimesField value={value} onChange={onChange} /></Block> } },
    { key: 'extras', label: 'Notes & Files', optional: true, showIf: open('extras'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="extras" label="Notes & Files" values={v} set={set}><NotesAndAttachments value={value} onChange={onChange} /></Block> } },
    { key: 'more', label: 'Add Details', optional: true, field: { kind: 'custom', render: (_value, onChange, v) => <details.Chips values={v} onChange={onChange} /> } },
  ];
  return (
    <FormDialog
      title="Edit Project"
      submitLabel="Save Changes"
      width="wide"
      fields={fields}
      values={{ ...values, more }}
      summary={summary}
      onSave={(v) => {
        const links = linksOf(v.links, linkOptions);
        const relinked = (v.links ?? '') !== values.links;
        const was = getProjectEdit(id);
        const edit: ProjectEdit = {
          ...was,
          title: (v.title ?? '').trim() || start.title,
          category: v.category,
          priority: (v.priority || 'Normal') as TaskPriority,
          needBy: v.needBy ?? '',
          // Where it is goes with the appliance it was about, once that's taken off
          ...(relinked && { request: { ...was?.request, links }, ...(start.links.some((l) => l.kind === 'Appliance' && !links.some((x) => linkKey(x) === linkKey(l))) && { room: '' }) }),
          description: (v.description ?? '').trim(),
          homeTimes: v.home ? (sentHomeTimes(readHomeTimes(v.home)) ?? null) : null,
          extras: v.extras ?? '',
        };
        saveProjectEdit(id, edit);
        // One you made keeps them on its own record too, so its rooms and appliances list it
        if (relinked && getOwnerJob(id)) {
          const item = links.find((l) => l.kind === 'Appliance')?.title ?? '';
          updateOwnerJob(id, { links, item, icon: item ? iconForSystem(item, fresh) : undefined });
        }
        price?.onChange(v.price ? toNumber(v.price) : undefined);
        onDone('Saved your changes.');
      }}
      onCancel={onCancel}
    />
  );
}
