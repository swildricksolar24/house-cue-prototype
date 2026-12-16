import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { Upload } from '../../../components/Upload/Upload';
import { FormDialog } from '../../shells/EditDialog';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { COVERAGE, WARRANTY_LENGTHS, WARRANTY_TYPES, warrantyEnd, type Warranty, type WarrantyFile } from './_warranties';
import './_add-warranty-dialog.css';

/**
 * Review change: Add Warranty on an appliance's Warranty tab (and the same pop-up to change one, expired or not). Asks who
 * gives it (Manufacturer – Standard or Extended, Installer, Home Warranty, Other), the provider, when it started and how
 * long it runs, the policy or registration number, what it covers (chips), its terms, and what goes with it: the
 * appliance's documents (tick them), uploaded files (the prototype keeps the name and size) and web links. Not a screen.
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
  const [files, setFiles] = useState<WarrantyFile[]>(warranty?.files ?? []);
  const [links, setLinks] = useState<string[]>(warranty?.links ?? []);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clear = (key: string) => errors[key] && setErrors(({ [key]: _, ...rest }) => rest);
  const toggle = (set: (f: (list: string[]) => string[]) => void, v: string) => set((list) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]));
  const addLink = () => {
    const url = link.trim();
    if (!url) return;
    if (!isUrl(url)) return setLinkError('Enter a web address starting with https://');
    if (!links.includes(url)) setLinks([...links, url]);
    setLink('');
    setLinkError(undefined);
  };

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
      label="End Date"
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
          files,
          // A link typed but not added yet goes with it
          links: isUrl(link) && !links.includes(link.trim()) ? [...links, link.trim()] : links,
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

          <div className="hc-warranty-form__group">
            <span className="hc-input__label">Files</span>
            <Upload
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.heic"
              hint="The warranty card, certificate or receipt. PDF or photo, up to 25 MB."
              onFiles={(picked) => setFiles((f) => [...f, ...picked.filter((p) => !f.some((x) => x.name === p.name)).map((p) => ({ name: p.name, size: sizeLabel(p.size) }))])}
            />
            {files.length > 0 && (
              <ul className="hc-warranty-form__list">
                {files.map((f) => (
                  <li key={f.name}>
                    <Icon name="document" size={20} />
                    <span className="hc-medium">{f.name}</span>
                    <span className="hc-small hc-muted">{f.size}</span>
                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((x) => x !== f))}>
                      <Icon name="close-small" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="hc-warranty-form__group">
            <div className="hc-warranty-form__link-row">
              <Input
                label="Web Links"
                placeholder="https://…"
                type="text"
                value={link}
                onValueChange={(v) => {
                  setLink(v);
                  setLinkError(undefined);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addLink();
                  }
                }}
                error={linkError}
              />
              <Button variant="secondary" size="small" leadingIcon="plus" onClick={addLink}>
                Add Link
              </Button>
            </div>
            {links.length > 0 && (
              <ul className="hc-warranty-form__list">
                {links.map((l) => (
                  <li key={l}>
                    <Icon name="information" size={20} />
                    <a className="hc-medium" href={l} target="_blank" rel="noreferrer">
                      {l}
                    </a>
                    <button type="button" aria-label={`Remove ${l}`} onClick={() => setLinks(links.filter((x) => x !== l))}>
                      <Icon name="close-small" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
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
  onClose,
}: {
  warranty: Warranty;
  onEdit?: () => void;
  onRemove?: () => void;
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
                        {c}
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
              {w.docs.map((d) => (
                <li key={`doc-${d}`}>
                  <Icon name="document" size={20} />
                  <span className="hc-medium">{d}</span>
                  <span className="hc-small hc-muted">Document</span>
                </li>
              ))}
              {w.files.map((f) => (
                <li key={`file-${f.name}`}>
                  <Icon name="document" size={20} />
                  <span className="hc-medium">{f.name}</span>
                  <span className="hc-small hc-muted">{f.size}</span>
                </li>
              ))}
              {w.links.map((l) => (
                <li key={`link-${l}`}>
                  <Icon name="information" size={20} />
                  <a className="hc-medium" href={l} target="_blank" rel="noreferrer">
                    {l}
                  </a>
                  <span className="hc-small hc-muted">Web link</span>
                </li>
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
