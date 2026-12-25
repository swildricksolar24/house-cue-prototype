import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { FormDialog } from '../../shells/EditDialog';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { COVERAGE, WARRANTY_LENGTHS, WARRANTY_TYPES, warrantyEnd, type Warranty, type WarrantyFile } from './_warranties';
import { AttachmentsEditor, linkName } from './_task-attachments';
import type { TaskAttachment } from './_tasks';
import { chipCase } from '../../../components/chipCase';
import './_add-warranty-dialog.css';

/**
 * Review change: Add Warranty on an appliance's Warranty tab (and the same pop-up to change one, expired or not). Asks who
 * gives it (Manufacturer – Standard or Extended, Installer, Home Warranty, Other), the provider, when it started and how
 * long it runs, the policy or registration number, what it covers (chips), its terms, and what goes with it: the
 * appliance's documents (tick them), and files and web links in one field as on a task (Add Files, Add Link, or drop
 * files on it; the prototype keeps a file's name and size). Not a screen.
 * Review change: easier to read: the fields are in four sections (Warranty Details, Coverage Period, What's Covered,
 * Paperwork) two to a row on the web; Coverage Period says when it ends (worked out from the start date and length, or
 * an End Date when those aren't known) and the title has its Active / Expired pill, both following what's typed.
 */

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const isUrl = (s: string) => /^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(s.trim());
/** Dec 1, 2026 */
const longDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const isoLongDate = (iso: string) => longDate(new Date(`${iso}T12:00:00`));

/** Review change: the Active / Expired pill beside a warranty's title */
export function WarrantyStatus({ active }: { active: boolean }) {
  return <StatusPill label={active ? 'Active' : 'Expired'} tone={active ? 'success' : 'neutral'} />;
}

/** A titled part of a warranty pop-up */
export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="hc-warranty-section" aria-labelledby={id}>
      <h3 id={id} className="hc-warranty-section__title hc-small-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function AddWarrantyDialog({
  warranty,
  itemName,
  docOptions,
  onSave,
  onRemove,
  onCancel,
}: {
  /** The warranty to change; none for a new one */
  warranty?: Warranty;
  itemName: string;
  /** The appliance's documents, to link */
  docOptions: string[];
  onSave: (w: Warranty) => void;
  onRemove?: () => void;
  onCancel: () => void;
}) {
  // A type or length that isn't one of the choices (typed under Other before) shows as Other with it typed in
  const typeListed = !warranty?.type || WARRANTY_TYPES.includes(warranty.type);
  const lengthListed = !warranty?.length || WARRANTY_LENGTHS.includes(warranty.length);
  const [type, setType] = useState(warranty?.type ? (typeListed ? warranty.type : 'Other') : '');
  const [otherType, setOtherType] = useState(typeListed ? '' : warranty!.type);
  const [provider, setProvider] = useState(warranty?.provider ?? '');
  const [policy, setPolicy] = useState(warranty?.policy ?? '');
  const [start, setStart] = useState(warranty?.start ?? '');
  const [length, setLength] = useState(warranty?.length ? (lengthListed ? warranty.length : 'Other') : '');
  const [otherLength, setOtherLength] = useState(lengthListed ? '' : warranty!.length);
  const [end, setEnd] = useState(warranty?.end ?? '');
  const [terms, setTerms] = useState(warranty?.terms ?? '');
  const [coverage, setCoverage] = useState<string[]>(warranty?.coverage ?? []);
  const [docs, setDocs] = useState<string[]>(warranty?.docs ?? []);
  // Review change: files and web links in one field, as on a task (Add Files, Add Link, or drop files on it)
  const [attached, setAttached] = useState<TaskAttachment[]>(() => [
    ...(warranty?.files ?? []).map<TaskAttachment>((f, i) => ({ id: `file-${i}`, kind: 'file', name: f.name, sizeText: f.size })),
    ...(warranty?.links ?? []).map<TaskAttachment>((l, i) => ({ id: `link-${i}`, kind: 'link', name: linkName(l), url: l })),
  ]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clear = (key: string) => errors[key] && setErrors(({ [key]: _, ...rest }) => rest);
  const toggle = (set: (f: (list: string[]) => string[]) => void, v: string) => set((list) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]));

  // When it ends, as typed so far: worked out from the start date and length, else the End Date
  const realType = type === 'Other' ? otherType.trim() : type;
  const realLength = length === 'Other' ? otherLength.trim() : length;
  const lifetime = /lifetime/i.test(realLength);
  const workedOut = lifetime ? null : warrantyEnd({ start, length: realLength });
  const endDate = lifetime ? null : (workedOut ?? (end ? new Date(`${end}T12:00:00`) : null));
  const active = lifetime || !endDate ? true : endDate.getTime() >= Date.now();
  // A new warranty shows its pill once there's an end (or it's lifetime)
  const showStatus = !!warranty || lifetime || !!endDate;

  const validate = () => {
    const missing: Record<string, string> = {};
    if (!type) missing.type = 'Choose a type.';
    else if (type === 'Other' && !otherType.trim()) missing.otherType = 'Enter what kind it is.';
    if (!provider.trim()) missing.provider = 'Enter who gives it.';
    // a length, unless the end date is known
    if (!length && !(end && !workedOut)) missing.length = 'Choose how long it runs, or add an end date.';
    else if (length === 'Other' && !otherLength.trim()) missing.otherLength = 'Enter how long it runs, e.g. 18 months.';
    setErrors(missing);
    return Object.keys(missing).length === 0;
  };

  const periodNote = lifetime ? (
    <p className="hc-warranty-period hc-medium">
      <Icon name="check" size={20} />
      Doesn’t end (lifetime cover)
    </p>
  ) : workedOut ? (
    <p className={`hc-warranty-period hc-medium${active ? '' : ' hc-warranty-period--expired'}`}>
      <Icon name="calendar" size={20} />
      <span>
        {active ? 'Ends' : 'Ended'} <strong>{longDate(workedOut)}</strong>
        <span className="hc-small hc-muted"> · from the start date and length</span>
      </span>
    </p>
  ) : (
    <DatePicker
      label="End Date" required={!length}
      value={end}
      onValueChange={(v) => {
        setEnd(v);
        clear('length');
      }}
      years={[1990, 2060]}
      helper="Or add a start date and length and it’s worked out for you."
    />
  );

  return (
    <FormDialog
      title={warranty ? `${warranty.provider} Warranty` : `Add Warranty for ${itemName}`}
      titleAside={showStatus ? <WarrantyStatus active={active} /> : undefined}
      description={warranty ? undefined : 'Who covers it, for how long, what it covers and the paperwork that goes with it.'}
      width="wide"
      fields={[]}
      values={{}}
      submitLabel={warranty ? 'Save Warranty' : 'Add Warranty'}
      extraAction={warranty && onRemove ? { label: 'Remove', onClick: onRemove } : undefined}
      beforeSave={validate}
      onSave={() =>
        onSave({
          id: warranty?.id ?? `warranty-${Date.now().toString(36)}`,
          type: realType,
          provider: provider.trim(),
          start,
          length: realLength,
          policy: policy.trim(),
          terms: terms.trim(),
          coverage,
          docs,
          files: attached.filter((a) => a.kind !== 'link').map<WarrantyFile>((a) => ({ name: a.name, size: a.sizeText ?? sizeLabel(a.size ?? 0) })),
          links: attached.flatMap((a) => (a.kind === 'link' && a.url ? [a.url] : [])),
          // the End Date counts only when the start date and length don't give one
          ...(end && !workedOut && !lifetime ? { end } : {}),
        })
      }
      onCancel={onCancel}
    >
      <div className="hc-warranty-form">
        <Section id="hc-warranty-s-details" title="Warranty Details">
          <div className="hc-warranty-grid">
            <div className="hc-warranty-grid__stack">
              <Select
                label="Warranty Type"
                required
                placeholder={type ? '' : 'Choose…'}
                options={WARRANTY_TYPES.map((t) => ({ value: t, label: t }))}
                value={type}
                onValueChange={(v) => {
                  setType(v);
                  clear('type');
                }}
                error={errors.type}
              />
              {type === 'Other' && (
                <Input label="Other Warranty Type" required placeholder="e.g. In-home service" value={otherType} onValueChange={(v) => { setOtherType(v); clear('otherType'); }} error={errors.otherType} />
              )}
            </div>
            <Input label="Provider" required placeholder="e.g. Bosch, or the installer’s business" value={provider} onValueChange={(v) => { setProvider(v); clear('provider'); }} error={errors.provider} />
            <Input className="hc-warranty-grid__wide" label="Policy or Registration Number" placeholder="e.g. WX-2291-0045" value={policy} onValueChange={setPolicy} />
          </div>
        </Section>

        <Section id="hc-warranty-s-period" title="Coverage Period">
          <div className="hc-warranty-grid">
            <DatePicker label="Start Date" value={start} onValueChange={setStart} years={[1990, 2030]} />
            <div className="hc-warranty-grid__stack">
              <Select
                label="Length"
                required={!end || !!workedOut}
                placeholder={length ? '' : 'Choose…'}
                options={WARRANTY_LENGTHS.map((t) => ({ value: t, label: t }))}
                value={length}
                onValueChange={(v) => {
                  setLength(v);
                  clear('length');
                }}
                error={errors.length}
              />
              {length === 'Other' && (
                <Input label="Other Length" required placeholder="e.g. 18 months" value={otherLength} onValueChange={(v) => { setOtherLength(v); clear('otherLength'); }} error={errors.otherLength} />
              )}
            </div>
            <div className="hc-warranty-grid__wide">{periodNote}</div>
          </div>
        </Section>

        <Section id="hc-warranty-s-covered" title="What’s Covered">
          <ChipGroup aria-label="Coverage">
            {COVERAGE.map((c) => (
              <Chip key={c} size="small" selected={coverage.includes(c)} onClick={() => toggle(setCoverage, c)}>
                {c}
              </Chip>
            ))}
          </ChipGroup>
          <Input label="Terms" placeholder="e.g. Register within 60 days; yearly service required" value={terms} onValueChange={setTerms} />
        </Section>

        <Section id="hc-warranty-s-paperwork" title="Paperwork">
          {docOptions.length > 0 && (
            <fieldset className="hc-warranty-form__group">
              <legend className="hc-input__label">Linked Documents</legend>
              <div className="hc-warranty-form__checks">
                {docOptions.map((d) => (
                  <label key={d} className="hc-warranty-form__check">
                    <input type="checkbox" checked={docs.includes(d)} onChange={() => toggle(setDocs, d)} />
                    <span className="hc-medium">{d}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <AttachmentsEditor
            label="Files and Links"
            accept=".pdf,.jpg,.jpeg,.png,.heic"
            value={attached}
            onChange={setAttached}
          />
        </Section>
      </div>
    </FormDialog>
  );
}

/**
 * Review change: a warranty's details, opened from its row on the Warranty tab, in the form's four sections (Warranty
 * Details, Coverage Period, What's Covered, Paperwork), with its Active / Expired pill beside the title (was a Status
 * row). Documents, files and web links open in a new tab. Edit Warranty opens the form with it filled in, Remove takes
 * it off; every warranty has both, expired or not, the one that came with the appliance too.
 */
export function WarrantyDetailsDialog({
  warranty: w,
  onEdit,
  onRemove,
  onChange,
  onClose,
}: {
  warranty: Warranty;
  onEdit?: () => void;
  onRemove?: () => void;
  /** Review change: a paperwork change made right here (a file renamed or deleted, a link changed or deleted, a document
   *  unlinked), with the line for the activity log */
  onChange?: (next: Warranty, title: string) => void;
  onClose: () => void;
}) {
  const end = warrantyEnd(w);
  const lifetime = /lifetime/i.test(w.length);
  const active = lifetime || !end || end.getTime() >= Date.now();
  const value = (v: string) => v || <span className="hc-muted">Not added</span>;
  const rows = (list: [string, ReactNode][], wide: string[] = []) => (
    <dl className="hc-warranty-details">
      {list.map(([k, v]) => (
        <div key={k} className={`hc-warranty-details__row${wide.includes(k) ? ' hc-warranty-details__row--wide' : ''}`}>
          <dt className="hc-small hc-muted">{k}</dt>
          <dd className="hc-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
  const attached = w.docs.length + w.files.length + w.links.length;
  return (
    <FormDialog
      title={`${w.provider} Warranty`}
      titleAside={<WarrantyStatus active={active} />}
      width="wide"
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel={onEdit ? 'Edit Warranty' : 'Done'}
      cancelLabel={onEdit ? 'Close' : null}
      extraAction={onRemove ? { label: 'Remove', onClick: onRemove } : undefined}
      onSave={() => (onEdit ? onEdit() : onClose())}
      onCancel={onClose}
    >
      <div className="hc-warranty-form">
        <Section id="hc-warranty-v-details" title="Warranty Details">
          {rows(
            [
              ['Warranty Type', value(w.type)],
              ['Provider', value(w.provider)],
              ['Policy or Registration Number', value(w.policy)],
            ],
            ['Policy or Registration Number'],
          )}
        </Section>
        <Section id="hc-warranty-v-period" title="Coverage Period">
          {rows([
            ['Start Date', value(w.start ? isoLongDate(w.start) : '')],
            ['Length', value(w.length)],
            [active ? 'Ends' : 'Ended', lifetime ? 'Doesn’t end (lifetime cover)' : value(end ? longDate(end) : '')],
          ])}
        </Section>
        <Section id="hc-warranty-v-covered" title="What’s Covered">
          {rows(
            [
              [
                'Coverage',
                w.coverage.length ? (
                  <ChipGroup>
                    {w.coverage.map((c) => (
                      <span key={c} className="hc-warranty-details__tag hc-small-semibold">
                        {chipCase(c)}
                      </span>
                    ))}
                  </ChipGroup>
                ) : (
                  value('')
                ),
              ],
              ['Terms', value(w.terms)],
            ],
            ['Coverage', 'Terms'],
          )}
        </Section>
        <Section id="hc-warranty-v-paperwork" title="Paperwork">
          {attached ? (
            <ul className="hc-warranty-form__list">
              {/* Review change: each line can be changed or deleted right here (Edit Warranty still changes it all) */}
              {w.docs.map((d) => (
                <PaperworkRow
                  key={`doc-${d}`}
                  icon="document"
                  name={d}
                  meta="Document"
                  removeLabel="Unlink"
                  removeNote="It stays in Documents."
                  onRemove={onChange && (() => onChange({ ...w, docs: w.docs.filter((x) => x !== d) }, `Unlinked ${d} from the ${w.provider} warranty`))}
                />
              ))}
              {w.files.map((f) => (
                <PaperworkRow
                  key={`file-${f.name}`}
                  icon="document"
                  name={f.name}
                  meta={f.size}
                  editLabel="File name"
                  removeLabel="Delete"
                  check={(v) => (!v ? 'Enter a file name' : v !== f.name && w.files.some((x) => x.name === v) ? 'Another file has this name' : undefined)}
                  onRename={onChange && ((v) => onChange({ ...w, files: w.files.map((x) => (x === f ? { ...x, name: v } : x)) }, `Renamed ${f.name} on the ${w.provider} warranty`))}
                  onRemove={onChange && (() => onChange({ ...w, files: w.files.filter((x) => x !== f) }, `Deleted ${f.name} from the ${w.provider} warranty`))}
                />
              ))}
              {w.links.map((l) => (
                <PaperworkRow
                  key={`link-${l}`}
                  icon="link"
                  name={l}
                  href={l}
                  meta="Web link"
                  editLabel="Web address"
                  removeLabel="Delete"
                  check={(v) => (!isUrl(v) ? 'Enter a web address starting with https://' : v !== l && w.links.includes(v) ? 'This link is already here' : undefined)}
                  onRename={onChange && ((v) => onChange({ ...w, links: w.links.map((x) => (x === l ? v : x)) }, `Changed a web link on the ${w.provider} warranty`))}
                  onRemove={onChange && (() => onChange({ ...w, links: w.links.filter((x) => x !== l) }, `Deleted a web link from the ${w.provider} warranty`))}
                />
              ))}
            </ul>
          ) : (
            <p className="hc-medium hc-muted">Nothing attached yet.</p>
          )}
        </Section>
      </div>
    </FormDialog>
  );
}

/**
 * Review change: one line of a warranty's paperwork in its details: the name (a web link opens in a new tab), then Edit
 * (a file's name, a link's address: the line becomes a box with Save and Cancel; Enter saves, Esc cancels) and Delete
 * (Unlink for a linked document), which asks in the line first.
 */
function PaperworkRow({
  icon,
  name,
  meta,
  href,
  editLabel,
  removeLabel,
  removeNote,
  check,
  onRename,
  onRemove,
}: {
  icon: 'document' | 'link';
  name: string;
  meta: string;
  href?: string;
  editLabel?: string;
  removeLabel: string;
  removeNote?: string;
  check?: (value: string) => string | undefined;
  onRename?: (value: string) => void;
  onRemove?: () => void;
}) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view');
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const save = () => {
    const v = value.trim();
    const problem = check?.(v);
    if (problem) return setError(problem);
    if (v !== name) onRename?.(v);
    setMode('view');
  };
  if (mode === 'edit')
    return (
      <li className="hc-warranty-paper hc-warranty-paper--edit">
        <Input
          label={editLabel ?? 'Name'}
          hideLabel
          value={value}
          autoFocus
          error={error}
          onValueChange={(v) => {
            setValue(v);
            setError(undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setMode('view');
            }
          }}
        />
        <Button size="small" onClick={save}>
          Save
        </Button>
        <Button size="small" variant="secondary" onClick={() => setMode('view')}>
          Cancel
        </Button>
      </li>
    );
  if (mode === 'confirm')
    return (
      <li className="hc-warranty-paper hc-warranty-paper--confirm" role="group" aria-label={`${removeLabel} ${name}`}>
        <Icon name={icon} size={20} />
        <span className="hc-medium">
          {removeLabel} {name}?{removeNote && <span className="hc-small hc-muted"> {removeNote}</span>}
        </span>
        <Button size="small" variant="destructive" onClick={onRemove}>
          {removeLabel}
        </Button>
        <Button size="small" variant="secondary" onClick={() => setMode('view')}>
          Cancel
        </Button>
      </li>
    );
  return (
    <li className="hc-warranty-paper">
      <Icon name={icon} size={20} />
      {href ? (
        <a className="hc-medium" href={href} target="_blank" rel="noreferrer">
          {name}
        </a>
      ) : (
        <span className="hc-medium">{name}</span>
      )}
      <span className="hc-small hc-muted">{meta}</span>
      {onRename && (
        <button
          type="button"
          className="hc-warranty-paper__tool"
          aria-label={`Edit ${name}`}
          title="Edit"
          onClick={() => {
            setValue(name);
            setError(undefined);
            setMode('edit');
          }}
        >
          <Icon name="edit" size={16} />
        </button>
      )}
      {onRemove && (
        <button type="button" className="hc-warranty-paper__tool" aria-label={`${removeLabel} ${name}`} title={removeLabel} onClick={() => setMode('confirm')}>
          <Icon name={removeLabel === 'Unlink' ? 'close-small' : 'delete'} size={16} />
        </button>
      )}
    </li>
  );
}
