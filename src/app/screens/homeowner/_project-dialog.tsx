import { Fragment, useState } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { itemPlaces } from '../../data/sample';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { ListPicker, makeDetails } from './_form-details';
import { saveProjectEdit, type ProjectEdit } from './_project-edits';
import { NotesAndAttachments, readExtras } from './_task-attachments';
import { DueChips, PriorityButtons, PriorityMark, TitleField } from './_task-fields';
import { dayLabel, SYSTEM_NAMES, WEEKDAYS_SHORT, type TaskPriority } from './_tasks';
import { HomeTimesField, readHomeTimes, sentHomeTimes, writeHomeTimes } from './_home-times';
import type { HomeTimes } from '../../prototype/availability';
import { useKindChips } from './_kind-chips';
import { OTHER_KIND, WORK_KINDS } from './_work-kinds';

/**
 * Review change (Edit Project): the project page's Edit, laid out like Add Task: the name as a headline, then Category,
 * Priority and Needed By as small chips (always showing), then "Add Details (optional)": Room or Appliance (a search box
 * over the list), Details, When You're Home and Notes & Files, each opening in place with Remove.
 */
export const PROJECT_CATEGORIES = WORK_KINDS;

/** "$1,250" as a number */
const toNumber = (s: string) => Number(s.replace(/[$,\s]/g, ''));

type Detail = 'room' | 'description' | 'home' | 'extras';
const details = makeDetails<Detail>([
  { key: 'room', label: 'Room or Appliance', cleared: '' },
  { key: 'description', label: 'Details', cleared: '' },
  { key: 'home', label: 'When You’re Home', cleared: '' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
// A quote request has no room (an appliance is linked on Request Quotes instead)
const quoteDetails = makeDetails<Exclude<Detail, 'room'>>([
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

export type ProjectStart = { title: string; category: string; priority: TaskPriority; needBy: string; budget?: string; room: string; description: string; homeTimes?: HomeTimes; extras: string };

export function EditProjectDialog({ id, start, fresh, quote, price, onDone, onCancel }: { id: string; /** It's still a quote request: named so, with its budget */ quote?: boolean; start: ProjectStart; fresh: boolean; /** Added with a vendor you'd picked (Add Project): its agreed price can be set or changed */ price?: { value: string; onChange: (n: number | undefined) => void }; onDone: (message: string) => void; onCancel: () => void }) {
  const categories = PROJECT_CATEGORIES.includes(start.category) || !start.category ? PROJECT_CATEGORIES : [...PROJECT_CATEGORIES, start.category];
  const places = [...itemPlaces, ...SYSTEM_NAMES(fresh)];
  const roomOptions = (start.room && !places.includes(start.room) ? [start.room, ...places] : places).map((p) => ({ value: p, label: p }));
  const values = {
    title: start.title,
    category: start.category,
    priority: start.priority,
    needBy: start.needBy,
    budget: start.budget ?? '',
    price: price?.value ?? '',
    room: quote ? '' : start.room,
    description: start.description,
    home: writeHomeTimes(start.homeTimes),
    extras: start.extras,
  };
  const x = readExtras(values.extras);
  const more = details.used({ room: !!values.room, description: !!values.description.trim(), home: !!values.home, extras: !!x.notes.trim() || x.attachments.length > 0 });
  const open = (k: Detail) => (v: Record<string, string>) => isOpen(v, k);
  const fields: FormDialogField[] = [
    { key: 'title', label: quote ? 'Request Name' : 'Project Name', field: { kind: 'custom', render: (value, onChange, _v, error) => <TitleField value={value} onChange={onChange} error={error} /> } },
    { key: 'category', label: 'Category', field: { kind: 'custom', render: (value, onChange) => <CategoryChips value={value} onChange={onChange} options={categories} /> } },
    { key: 'priority', label: 'Priority', field: { kind: 'custom', render: (value, onChange) => <PriorityButtons value={value} onChange={onChange} chips /> } },
    { key: 'needBy', label: 'Want Project Completed By', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Want Project Completed By" /> } },
    ...(quote ? [{ key: 'budget', label: 'Budget', optional: true, field: { kind: 'text', placeholder: 'e.g. Up to $300' } } as FormDialogField] : []),
    ...(price ? [{ key: 'price', label: 'Agreed Price', optional: true, validate: (s: string) => (toNumber(s) > 0 ? undefined : 'Enter an amount, like 250.'), field: { kind: 'text', placeholder: 'e.g. $250' } } as FormDialogField] : []),
    {
      key: 'room',
      label: 'Room or Appliance',
      optional: true,
      showIf: (v) => !quote && open('room')(v),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="room" values={v} set={set}>
            <ListPicker k="room" label="Room or Appliance" search="Search rooms and appliances" options={roomOptions} value={value} onChange={onChange} />
          </Block>
        ),
      },
    },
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
    { key: 'more', label: 'Add Details', optional: true, field: { kind: 'custom', render: (_value, onChange, v) => (quote ? <quoteDetails.Chips values={v} onChange={onChange} /> : <details.Chips values={v} onChange={onChange} />) } },
  ];
  return (
    <FormDialog
      title={quote ? 'Edit Request' : 'Edit Project'}
      submitLabel="Save Changes"
      width="wide"
      fields={fields}
      values={{ ...values, more }}
      summary={summary}
      onSave={(v) => {
        const edit: ProjectEdit = {
          title: (v.title ?? '').trim() || start.title,
          category: v.category,
          priority: (v.priority || 'Normal') as TaskPriority,
          needBy: v.needBy ?? '',
          budget: (v.budget ?? '').trim() || undefined,
          room: quote ? undefined : !v.room || v.room === 'None' ? '' : v.room,
          description: (v.description ?? '').trim(),
          homeTimes: v.home ? (sentHomeTimes(readHomeTimes(v.home)) ?? null) : null,
          extras: v.extras ?? '',
        };
        saveProjectEdit(id, edit);
        price?.onChange(v.price ? toNumber(v.price) : undefined);
        onDone('Saved your changes.');
      }}
      onCancel={onCancel}
    />
  );
}
