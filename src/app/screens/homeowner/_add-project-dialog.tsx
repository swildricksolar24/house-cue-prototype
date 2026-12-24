import { useEffect } from 'react';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { itemPlaces } from '../../data/sample';
import { useNewUser } from '../../prototype/newUser';
import { saveOwnerJob, type OwnerJob } from '../../prototype/ownerJobs';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { ListPicker, makeDetails } from './_form-details';
import { categoryOf, knownVendors, vendorOptions } from './_known-vendors';
import { CategoryChips, PROJECT_CATEGORIES } from './_project-dialog';
import { saveProjectEdit, type ProjectEdit } from './_project-edits';
import { NotesAndAttachments } from './_task-attachments';
import { ChoiceChips, DueChips, TitleField } from './_task-fields';
import { dayLabel, SYSTEM_NAMES, WEEKDAYS_SHORT } from './_tasks';
import './_add-project-dialog.css';

/**
 * Review change (Add Project): a project for work with a vendor you've already picked, so there's no quote behind it. It
 * needs only its name and the vendor: one from your list or HouseCue, or one of your own by name. The visit and the
 * agreed price can wait. Without a vendor, Request Quotes takes what's typed so far to the request form.
 * Review change (Convert to Project, a task's Actions): with `task` it asks only who's doing the work, the visit and the
 * price; the name, place, details and files come from the task, and the project stays linked to it.
 * `item` (an appliance's Upcoming) starts Room or Appliance on that appliance.
 */
export type FromTask = {
  /** The task as a job (its request draft, when one was started: that draft becomes the project) */
  job: Omit<OwnerJob, 'id' | 'updated'> & { id?: string };
  /** The task's own files and priority */
  edit: ProjectEdit;
};
/** What Convert to Project asks */
const TASK_FIELDS = ['own', 'vendor', 'contact', 'date', 'time', 'price'];
type Detail = 'room' | 'description' | 'extras';
const details = makeDetails<Detail>([
  { key: 'room', label: 'Room or Appliance', cleared: '' },
  { key: 'description', label: 'Details', cleared: '' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
const { isOpen, Block } = details;

const TIMES = ['8–10 AM', '10 AM–12 PM', '1–3 PM', '3–5 PM'];
const longDay = (iso: string) => `${WEEKDAYS_SHORT[new Date(`${iso}T12:00`).getDay()]}, ${dayLabel(iso)}`;
/** "$1,250" → 1250; NaN when it isn't an amount */
export const readAmount = (s?: string) => Number((s ?? '').replace(/[$,\s]/g, ''));
export const amountError = (s: string) => (readAmount(s) > 0 ? undefined : 'Enter an amount, like 250.');

const BLANK: Omit<OwnerJob, 'id' | 'updated' | 'title' | 'stage'> = { item: '', description: '', room: '', roomItem: '', base: 'from=jobs', needBy: '', home: [], urgency: 0, quoteWindow: 0 };

export function AddProjectDialog({ task, item = '', onAdded, onQuotes, onCancel }: { task?: FromTask; item?: string; onAdded: (id: string) => void; /** No vendor yet: on to Request Quotes, with what was typed (its search) */ onQuotes: (typed: string) => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const vendors = knownVendors(fresh);
  const options = vendorOptions(fresh);
  const places = [...itemPlaces, ...SYSTEM_NAMES(fresh)].map((p) => ({ value: p, label: p }));
  const tradeOf = (name: string) => categoryOf(vendors.find((x) => x.name === name)?.trade);

  // Convert to Project starts at Vendor (the dialog itself starts at the first box to type in, Agreed Price here)
  const converting = !!task;
  useEffect(() => {
    if (converting) document.querySelector<HTMLElement>('[role=dialog] .hc-addproj-vendor button, [role=dialog] .hc-addproj-vendor input')?.focus();
  }, [converting]);

  const toQuotes = (v: Record<string, string>) => {
    if (task) return onQuotes('');
    const typed = new URLSearchParams();
    for (const [k, from] of [['title', 'title'], ['describe', 'description'], ['category', 'category']]) if ((v[from] ?? '').trim()) typed.set(k, v[from].trim());
    onQuotes(typed.toString());
  };

  const fields: FormDialogField[] = [
    { key: 'title', label: 'Project Name', missingText: 'Enter a name for the project.', field: { kind: 'custom', render: (value, onChange, _v, error) => <TitleField value={value} onChange={onChange} error={error} /> } },
    // Set by the vendor field; no control of its own
    { key: 'own', label: 'Own vendor', optional: true, field: { kind: 'custom', render: () => null } },
    {
      key: 'vendor',
      label: 'Vendor',
      missingText: 'Choose the vendor you’re working with, or request quotes.',
      field: {
        kind: 'custom',
        render: (value, onChange, v, error, set) => {
          const own = v.own === '1';
          return (
            <div className="hc-addproj-vendor">
              {own ? (
                <Input label="Vendor" required placeholder="e.g. Desert Door & Glass" value={value} onValueChange={onChange} error={error} />
              ) : (
                <ListPicker
                  k="vendor"
                  label="Vendor"
                  required
                  search="Search vendors"
                  options={options}
                  value={value}
                  error={error}
                  onChange={(name) => {
                    onChange(name);
                    // Their trade says what kind of work it is, until you pick one yourself
                    if (!v.category || v.category === tradeOf(value)) set?.('category', tradeOf(name));
                  }}
                />
              )}
              <div className="hc-addproj-vendor__links">
                <Button variant="link" size="small" onClick={() => (onChange(''), set?.('own', own ? '' : '1'))}>
                  {own ? 'Choose from the List' : 'Vendor Not Listed?'}
                </Button>
                <Button variant="link" size="small" onClick={() => toQuotes(v)}>
                  No Vendor Yet? Request Quotes
                </Button>
              </div>
            </div>
          );
        },
      },
    },
    { key: 'contact', label: 'Phone or Email', optional: true, showIf: (v) => v.own === '1', field: { kind: 'text', placeholder: 'So you can reach them from the project' } },
    {
      key: 'category',
      label: 'Category',
      optional: true,
      field: { kind: 'custom', render: (value, onChange) => <CategoryChips value={value} onChange={onChange} options={!value || PROJECT_CATEGORIES.includes(value) ? PROJECT_CATEGORIES : [...PROJECT_CATEGORIES, value]} /> },
    },
    { key: 'date', label: 'Visit Date', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Visit Date" /> } },
    { key: 'time', label: 'Visit Time', optional: true, showIf: (v) => !!v.date, field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="Visit Time" options={TIMES} value={value} onChange={onChange} other={false} /> } },
    {
      key: 'price',
      label: 'Agreed Price',
      optional: true,
      validate: amountError,
      field: {
        kind: 'custom',
        render: (value, onChange, v, error) => (
          <Input
            label="Agreed Price"
            placeholder="e.g. $250"
            value={value}
            onValueChange={onChange}
            error={error}
            helper={v.own === '1' ? 'You pay them directly. HouseCue doesn’t hold it.' : 'Held on your Visa ending 4242 and paid only when you sign off. Leave it empty if you haven’t agreed one.'}
          />
        ),
      },
    },
    {
      key: 'room',
      label: 'Room or Appliance',
      optional: true,
      showIf: (v) => isOpen(v, 'room'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="room" values={v} set={set}>
            <ListPicker k="room" label="Room or Appliance" search="Search rooms and appliances" options={places} value={value} onChange={onChange} />
          </Block>
        ),
      },
    },
    {
      key: 'description',
      label: 'Details',
      optional: true,
      showIf: (v) => isOpen(v, 'description'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="description" values={v} set={set}>
            <Input label="Details" type="multiline" rows={3} placeholder="What’s being done" value={value} onValueChange={onChange} />
          </Block>
        ),
      },
    },
    {
      key: 'extras',
      label: 'Notes & Files',
      optional: true,
      showIf: (v) => isOpen(v, 'extras'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="extras" label="Notes & Files" values={v} set={set}>
            <NotesAndAttachments value={value} onChange={onChange} />
          </Block>
        ),
      },
    },
    { key: 'more', label: 'Add Details', optional: true, field: { kind: 'custom', render: (_value, onChange, v) => <details.Chips values={v} onChange={onChange} /> } },
  ];

  return (
    <FormDialog
      title={task ? 'Convert to Project' : 'Add Project'}
      description={task ? `Who’s handling “${task.job.title}”? Its details and files come with it, and the task stays linked.` : 'For work with a vendor you’ve already picked.'}
      submitLabel={task ? 'Convert to Project' : 'Add Project'}
      width="wide"
      fields={task ? fields.filter((f) => TASK_FIELDS.includes(f.key)) : fields}
      values={{ title: '', own: '', vendor: '', contact: '', category: '', date: '', time: '', price: '', room: item, description: '', extras: '', more: item && 'room' }}
      onSave={(v) => {
        const room = v.room === 'None' ? '' : (v.room ?? '');
        // A name typed in that's one of ours is that vendor
        const listed = vendors.find((x) => x.name.toLowerCase() === v.vendor.toLowerCase());
        const j = saveOwnerJob({
          ...(task ? { ...task.job, askPros: undefined } : { ...BLANK, title: v.title, item: room, description: v.description ?? '' }),
          stage: 'booked',
          direct: true,
          added: true,
          outside: listed ? undefined : true,
          contact: listed ? undefined : v.contact || undefined,
          proName: listed?.name ?? v.vendor,
          visit: v.date ? [longDay(v.date), v.time].filter(Boolean).join(', ') : undefined,
          price: v.price ? readAmount(v.price) : undefined,
        });
        if (task) saveProjectEdit(j.id, { ...task.edit, category: tradeOf(listed?.name ?? '') || undefined });
        else saveProjectEdit(j.id, { category: v.category || undefined, room: room || undefined, description: v.description || undefined, extras: v.extras || undefined });
        onAdded(j.id);
      }}
      onCancel={onCancel}
    />
  );
}
