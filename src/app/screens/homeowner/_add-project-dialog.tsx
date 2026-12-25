import { Fragment, useEffect, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Input } from '../../../components/Input/Input';
import { Icon } from '../../../components/Icon/Icon';
import { itemPlaces } from '../../data/sample';
import { plural } from '../../format';
import { useNewUser } from '../../prototype/newUser';
import { saveOwnerJob, type OwnerJob } from '../../prototype/ownerJobs';
import { keepTyped } from '../../prototype/requestQuotes';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { ListPicker, makeDetails } from './_form-details';
import { hasMedia, jobMediaOf, keepMedia, KindChips, kindsIn, LINKS, LinksField, linksOf, MediaField, readList, readMedia, suggestKind } from './_job-fields';
import { categoryOf, knownVendors, vendorOptions } from './_known-vendors';
import { contactFields, sendInvite, TRACKING_NOTE } from './_project-outside';
import { saveProjectEdit, type ProjectEdit } from './_project-edits';
import { readTop, WhatMatters } from './_quote-choices';
import { NotesAndAttachments } from './_task-attachments';
import { ChoiceChips, DueChips, PriorityButtons, TitleField } from './_task-fields';
import { writeLinks } from './_task-smart';
import { dayLabel, iconForSystem, linkKey, useLinkables, WEEKDAYS_SHORT, type TaskPriority } from './_tasks';
import { OTHER_KIND } from './_work-kinds';
import './_add-project-dialog.css';

/**
 * Review change (Add Project): a project for work with a vendor you've already picked, so there's no quote behind it. It
 * needs only its name and the vendor: one from your list or HouseCue, or one of your own by name. The visit and the
 * agreed price can wait. Without a vendor, Request Quotes takes what's filled in so far to the request form.
 * Review change (from Request Quotes): it asks about the job the way that form does (_job-fields.tsx: kinds of work with one
 * suggested, photos, video and sound, links), and for what your agent watches the project against: the day you want it
 * done, a spending limit and what matters most. Nothing about finding or comparing vendors: you have one.
 * Review change (Convert to Project, a task's Actions): with `task` it asks only who's doing the work, the visit and the
 * price, a spending limit, and a finish date when the task has no due date; the name, place, details and files come from
 * the task, and the project stays linked to it.
 * Review change (Tracking Only): Vendor Not Listed? asks for the business name, who to ask for, and a phone number or an
 * email, says what you don't get with a vendor who isn't on HouseCue, and offers to invite them (_project-outside.tsx).
 * `item` (an appliance's Upcoming) starts it linked to that appliance.
 */
export type FromTask = {
  /** The task as a job (its request draft, when one was started: that draft becomes the project) */
  job: Omit<OwnerJob, 'id' | 'updated'> & { id?: string };
  /** The task's own files and priority */
  edit: ProjectEdit;
};
/** What Convert to Project asks */
const TASK_FIELDS = ['own', 'vendor', 'contactName', 'phone', 'email', 'tracking', 'invite', 'date', 'time', 'price', 'needBy', 'limit'];
type V = Record<string, string>;
type Detail = 'limit' | 'top' | 'visit' | 'priority' | 'room' | 'extras';
const details = makeDetails<Detail>([
  { key: 'limit', label: 'Spending Limit', cleared: '' },
  { key: 'top', label: 'What Matters Most', cleared: '' },
  { key: 'visit', label: 'Before They Visit', cleared: '' },
  { key: 'priority', label: 'Priority', cleared: 'Normal' },
  { key: 'room', label: 'Room', cleared: '' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
const { isOpen, Block } = details;
const open = (k: Detail) => (v: V) => isOpen(v, k);

const ownVendor = (v: V) => v.own === '1';
const SECTIONS = [
  { id: 'job', title: 'The Job', hint: 'What’s being done. Photos from before the work help if something comes up later.' },
  { id: 'who', title: 'Vendor and Visit', hint: 'Who’s doing it, and when they’re coming if you know.' },
  { id: 'terms', title: 'Price and Deadline', hint: (v: V) => (ownVendor(v) ? 'What you agreed with them, and when you want it done.' : 'What you agreed. With a deadline, your agent can tell you if it’s running late.') },
  { id: 'more', title: 'More', hint: 'Optional: anything else worth keeping with the project.' },
];

const TIMES = ['8–10 AM', '10 AM–12 PM', '1–3 PM', '3–5 PM'];
const longDay = (iso: string) => `${WEEKDAYS_SHORT[new Date(`${iso}T12:00`).getDay()]}, ${dayLabel(iso)}`;
/** "$1,250" → 1250; NaN when it isn't an amount */
export const readAmount = (s?: string) => Number((s ?? '').replace(/[$,\s]/g, ''));
export const amountError = (s: string) => (readAmount(s) > 0 ? undefined : 'Enter an amount, like 250.');

/** "Up to $300", as Request Quotes keeps a budget; it's what your agent holds the price to (spendLimit) */
const limitText = (s?: string) => (s ? `Up to $${readAmount(s).toLocaleString('en-US')}` : '');
const carrier = (key: string): FormDialogField => ({ key, label: key, optional: true, field: { kind: 'custom', render: () => null } });

/** What will be saved, by the buttons */
function summary(v: V) {
  const m = readMedia(v.media);
  const items = [v.vendor, v.date ? `Visit ${longDay(v.date)}` : 'No visit yet', v.needBy && `Completed by ${longDay(v.needBy)}`, v.price && readAmount(v.price) > 0 && `$${readAmount(v.price).toLocaleString('en-US')}`, m.photos.length > 0 && plural(m.photos.length, 'photo')].filter(Boolean);
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden>·</span>}
          <span>{x}</span>
        </Fragment>
      ))}
      {!v.needBy && !ownVendor(v) && (
        <span className="hc-rq-tip">
          <Icon name="sparkle" size={16} /> Add a deadline so your agent can watch it.
        </span>
      )}
    </>
  );
}

const BLANK: Omit<OwnerJob, 'id' | 'updated' | 'title' | 'stage'> = { item: '', description: '', room: '', roomItem: '', base: 'from=jobs', needBy: '', home: [], urgency: 0, quoteWindow: 0 };

export function AddProjectDialog({ task, item = '', onAdded, onQuotes, onCancel }: { task?: FromTask; item?: string; onAdded: (id: string) => void; /** No vendor yet: on to Request Quotes, with what was typed (its search) */ onQuotes: (typed: string) => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const vendors = knownVendors(fresh);
  const options = vendorOptions(fresh);
  const linkables = useLinkables();
  const links = LINKS.flatMap((k) => linkables[k]);
  const [about] = useState(() => links.find((l) => l.kind === 'Appliance' && l.title === item));
  const tradeOf = (name: string) => categoryOf(vendors.find((x) => x.name === name)?.trade);

  // Convert to Project starts at Vendor (the dialog itself starts at the first box to type in, Agreed Price here)
  const converting = !!task;
  useEffect(() => {
    if (converting) document.querySelector<HTMLElement>('[role=dialog] .hc-addproj-vendor button, [role=dialog] .hc-addproj-vendor input')?.focus();
  }, [converting]);

  const toQuotes = (v: Record<string, string>) => {
    if (task) return onQuotes('');
    const { title, category, autoKind, kindOff, ownKind, description, needBy } = v;
    keepTyped({
      ...{ title, category, autoKind, kindOff, ownKind, description, needBy },
      media: hasMedia(readMedia(v.media)) ? v.media : '',
      links: v.links,
      top: v.top,
      budget: readAmount(v.limit) > 0 ? limitText(v.limit) : '',
      visit: v.visit,
      extras: v.extras,
      ...(v.priority !== 'Normal' && { priority: v.priority, ownPriority: '1' }),
    });
    onQuotes('typed=1');
  };

  const fields: FormDialogField[] = [
    { key: 'title', label: 'Project Name', section: 'job', missingText: 'Enter a name for the project.', field: { kind: 'custom', render: (value, onChange, v, error, set) => <TitleField name="Project Name" placeholder="e.g. Fix the patio door" missing="Enter a name for the project." value={value} error={error} onChange={(x) => (onChange(x), suggestKind(v, set, `${x} ${v.description}`))} /> } },
    { key: 'category', label: 'Kind of Work', section: 'job', optional: true, field: { kind: 'custom', render: (value, onChange, v, error, set) => <KindChips v={v} value={value} error={error} onChange={onChange} set={set!} /> } },
    {
      key: 'ownKind',
      label: 'What Kind of Work',
      section: 'job',
      optional: true,
      showIf: (v) => readList(v.category).includes(OTHER_KIND),
      field: { kind: 'custom', render: (value, onChange) => <Input label="What Kind of Work" autoFocus placeholder="e.g. Chimney sweep" helper="More than one? Put a comma between them." value={value} onValueChange={onChange} /> },
    },
    // The suggested kind, the ones you took off, and the one that came from the vendor's trade
    ...['autoKind', 'kindOff', 'vendorKind'].map(carrier),
    {
      key: 'description',
      label: 'Details',
      section: 'job',
      optional: true,
      field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Input label="Details" type="multiline" rows={3} placeholder="What’s being done, and anything you agreed on" value={value} onValueChange={(x) => (onChange(x), suggestKind(v, set, `${v.title} ${x}`))} /> },
    },
    { key: 'media', label: 'Photos, Video and Sound', section: 'job', optional: true, field: { kind: 'custom', render: (value, onChange) => <MediaField label="Photos, Video and Sound" value={value} onChange={onChange} /> } },
    { key: 'links', label: 'Linked To', section: 'job', optional: true, field: { kind: 'custom', render: (value, onChange, v) => <LinksField label="Linked To" value={value} onChange={onChange} options={links} words={`${v.title} ${v.description}`} /> } },
    // Set by the vendor field; no control of its own
    { key: 'own', label: 'Own vendor', optional: true, field: { kind: 'custom', render: () => null } },
    {
      key: 'vendor',
      label: 'Vendor',
      section: 'who',
      missingText: 'Choose the vendor you’re working with, or request quotes.',
      field: {
        kind: 'custom',
        render: (value, onChange, v, error, set) => {
          const own = v.own === '1';
          return (
            <div className="hc-addproj-vendor">
              {own ? (
                <Input label="Business Name" required autoFocus placeholder="e.g. Desert Door & Glass" value={value} onValueChange={onChange} error={error && 'Enter the business name.'} />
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
                    // Their trade says what kind of work it is, with any others you picked; another vendor's takes its place
                    const trade = tradeOf(name);
                    const rest = readList(v.category).filter((k) => k !== v.vendorKind);
                    const adds = !!trade && !rest.includes(trade);
                    set?.('category', [...rest, ...(adds ? [trade] : [])].join(','));
                    set?.('vendorKind', adds ? trade : '');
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
    ...contactFields({ section: 'who', showIf: ownVendor }),
    { key: 'tracking', label: 'Tracking Only', section: 'who', optional: true, showIf: ownVendor, field: { kind: 'custom', render: () => <Banner tone="info" title="Tracking Only">{TRACKING_NOTE}</Banner> } },
    {
      key: 'invite',
      label: 'Invite Them to HouseCue',
      section: 'who',
      optional: true,
      showIf: ownVendor,
      field: {
        kind: 'custom',
        render: (value, onChange) => (
          <Checkbox
            checked={value === '1'}
            onChange={(e) => onChange(e.target.checked ? '1' : '')}
            label={
              <span className="hc-addproj-invite">
                Invite Them to HouseCue
                <span className="hc-small hc-muted">If they pass our checks and accept this job, you get the full project. We share your first name and the kind of work, not your address, price or notes.</span>
              </span>
            }
          />
        ),
      },
    },
    { key: 'date', label: 'Visit Date', section: 'who', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Visit Date" /> } },
    { key: 'time', label: 'Visit Time', section: 'who', optional: true, showIf: (v) => !!v.date, field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="Visit Time" options={TIMES} value={value} onChange={onChange} other={false} /> } },
    {
      key: 'price',
      label: 'Agreed Price',
      section: 'terms',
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
    { key: 'needBy', label: 'Want Project Completed By', section: 'terms', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Want Project Completed By" /> } },
    {
      key: 'limit',
      label: 'Spending Limit',
      section: 'more',
      optional: true,
      validate: amountError,
      showIf: (v) => !!task || isOpen(v, 'limit'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, error, set) => (
          <Block k="limit" values={v} set={set} fixed={!!task}>
            <Input label="Spending Limit" placeholder="e.g. $400" value={value} onValueChange={onChange} error={error} helper={ownVendor(v) ? 'The most you’d spend with extras. They don’t see it.' : 'The most you’d spend with extras. Your agent tells you if a charge goes past it. Only you and your agent see it.'} />
          </Block>
        ),
      },
    },
    { key: 'top', label: 'What Matters Most', section: 'more', optional: true, showIf: open('top'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="top" label="What Matters Most" values={v} set={set}><WhatMatters any value={value} onChange={onChange} /></Block> } },
    { key: 'visit', label: 'Before They Visit', section: 'more', optional: true, showIf: open('visit'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="visit" values={v} set={set}><Input label="Before They Visit" type="multiline" rows={2} placeholder="Parking, pets, stairs, tight spaces" value={value} onValueChange={onChange} /></Block> } },
    { key: 'priority', label: 'Priority', section: 'more', optional: true, showIf: open('priority'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="priority" values={v} set={set}><PriorityButtons value={value} onChange={onChange} chips /></Block> } },
    {
      key: 'room',
      label: 'Room',
      section: 'more',
      optional: true,
      showIf: open('room'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="room" values={v} set={set}>
            <ListPicker k="room" label="Room" search="Search rooms" options={itemPlaces.map((p) => ({ value: p, label: p }))} value={value} onChange={onChange} />
          </Block>
        ),
      },
    },
    {
      key: 'extras',
      label: 'Notes & Files',
      section: 'more',
      optional: true,
      showIf: open('extras'),
      field: {
        kind: 'custom',
        render: (value, onChange, v, _e, set) => (
          <Block k="extras" label="Notes & Files" values={v} set={set}>
            <NotesAndAttachments value={value} onChange={onChange} />
          </Block>
        ),
      },
    },
    { key: 'more', label: 'Add Details', section: 'more', optional: true, field: { kind: 'custom', render: (_value, onChange, v) => <details.Chips values={v} onChange={onChange} /> } },
  ];

  return (
    <FormDialog
      title={task ? 'Convert to Project' : 'Add Project'}
      description={task ? `Who’s handling “${task.job.title}”? Its details and files come with it, and the task stays linked.` : 'For work with a vendor you’ve already picked.'}
      submitLabel={task ? 'Convert to Project' : 'Add Project'}
      width="wide"
      sections={task ? undefined : SECTIONS}
      sectionsLayout="cards"
      summary={task ? undefined : summary}
      fields={task ? fields.filter((f) => TASK_FIELDS.includes(f.key) && !(f.key === 'needBy' && task.job.needBy)) : fields}
      values={{ title: '', category: '', description: '', media: '', links: about ? writeLinks([linkKey(about)]) : '', own: '', vendor: '', contactName: '', phone: '', email: '', invite: '1', date: '', time: '', price: '', needBy: '', limit: task?.job.budget?.match(/^Up to \$([\d,]+)/)?.[1] ?? '', top: '', visit: '', priority: 'Normal', room: '', extras: '', more: '' }}
      onSave={(v) => {
        const room = v.room === 'None' ? '' : (v.room ?? '');
        // A name typed in that's one of ours is that vendor
        const listed = vendors.find((x) => x.name.toLowerCase() === v.vendor.trim().toLowerCase());
        const media = readMedia(v.media);
        const linked = linksOf(v.links, links);
        const appliance = linked.find((l) => l.kind === 'Appliance')?.title ?? '';
        const kinds = kindsIn(v);
        const j = saveOwnerJob({
          ...(task
            ? { ...task.job, askPros: undefined, needBy: v.needBy || task.job.needBy }
            : {
                ...BLANK,
                title: v.title,
                item: appliance,
                icon: appliance ? iconForSystem(appliance, fresh) : undefined,
                room,
                description: v.description ?? '',
                needBy: v.needBy ?? '',
                category: kinds[0],
                kinds: kinds.length ? kinds : undefined,
                links: linked,
                priorities: readTop(v.top),
                priority: (v.priority || 'Normal') as TaskPriority,
                visitNotes: v.visit || undefined,
                extras: v.extras || undefined,
                ...jobMediaOf(media),
              }),
          budget: limitText(v.limit) || undefined,
          stage: 'booked',
          direct: true,
          added: true,
          outside: listed ? undefined : true,
          ...(!listed && { contactName: v.contactName?.trim() || undefined, phone: v.phone?.trim() || undefined, email: v.email?.trim() || undefined }),
          proName: listed?.name ?? v.vendor.trim(),
          visit: v.date ? [longDay(v.date), v.time].filter(Boolean).join(', ') : undefined,
          price: v.price ? readAmount(v.price) : undefined,
        });
        if (task) saveProjectEdit(j.id, { ...task.edit, category: tradeOf(listed?.name ?? '') || undefined });
        else keepMedia(j.id, media);
        if (!listed && v.invite === '1') sendInvite(j.id, { name: v.vendor.trim(), contactName: v.contactName?.trim(), email: v.email?.trim(), kind: j.category });
        onAdded(j.id);
      }}
      onCancel={onCancel}
    />
  );
}
