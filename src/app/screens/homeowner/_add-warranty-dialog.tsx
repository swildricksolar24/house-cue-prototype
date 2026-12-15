import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Upload } from '../../../components/Upload/Upload';
import { FormDialog } from '../../shells/EditDialog';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { COVERAGE, WARRANTY_LENGTHS, WARRANTY_TYPES, type Warranty, type WarrantyFile } from './_warranties';
import './_add-warranty-dialog.css';

/**
 * Review change: Add Warranty on an appliance's Warranty tab (and the same pop-up to view and change one). Asks who
 * gives it (Manufacturer – Standard or Extended, Installer, Home Warranty, Other), the provider, when it started and how
 * long it runs, the policy or registration number, what it covers (chips), its terms, and what goes with it: the
 * appliance's documents (tick them), uploaded files (the prototype keeps the name and size) and web links. Not a screen.
 */

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const isUrl = (s: string) => /^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(s.trim());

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
  const [coverage, setCoverage] = useState<string[]>(warranty?.coverage ?? []);
  const [docs, setDocs] = useState<string[]>(warranty?.docs ?? []);
  const [files, setFiles] = useState<WarrantyFile[]>(warranty?.files ?? []);
  const [links, setLinks] = useState<string[]>(warranty?.links ?? []);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string>();
  const toggle = (set: (f: (list: string[]) => string[]) => void, v: string) => set((list) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]));
  const addLink = () => {
    const url = link.trim();
    if (!url) return;
    if (!isUrl(url)) return setLinkError('Enter a web address starting with https://');
    if (!links.includes(url)) setLinks([...links, url]);
    setLink('');
    setLinkError(undefined);
  };

  const after = (
    <div className="hc-warranty-form">
      <fieldset className="hc-warranty-form__group">
        <legend className="hc-input__label">Coverage</legend>
        <ChipGroup>
          {COVERAGE.map((c) => (
            <Chip key={c} size="small" selected={coverage.includes(c)} onClick={() => toggle(setCoverage, c)}>
              {c}
            </Chip>
          ))}
        </ChipGroup>
      </fieldset>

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
    </div>
  );

  return (
    <FormDialog
      title={warranty ? `${warranty.provider} Warranty` : `Add Warranty for ${itemName}`}
      description="What kind of warranty it is, how long it runs, what it covers, and the paperwork that goes with it."
      width="wide"
      fields={[
        { key: 'type', label: 'Warranty Type', field: { kind: 'select', options: WARRANTY_TYPES } },
        { key: 'provider', label: 'Provider', field: { kind: 'text', placeholder: 'e.g. Bosch, or the installer’s business' } },
        { key: 'start', label: 'Start Date', field: { kind: 'date' }, optional: true },
        { key: 'length', label: 'Length', field: { kind: 'select', options: WARRANTY_LENGTHS } },
        { key: 'policy', label: 'Policy or Registration Number', field: { kind: 'text', placeholder: 'e.g. WX-2291-0045' }, optional: true },
        { key: 'terms', label: 'Terms', field: { kind: 'text', placeholder: 'e.g. Register within 60 days; yearly service required' }, optional: true },
      ]}
      values={{
        type: warranty?.type ?? '',
        provider: warranty?.provider ?? '',
        start: warranty?.start ?? '',
        length: warranty?.length ?? '',
        policy: warranty?.policy ?? '',
        terms: warranty?.terms ?? '',
      }}
      after={after}
      submitLabel={warranty ? 'Save Warranty' : 'Add Warranty'}
      extraAction={warranty && onRemove ? { label: 'Remove', onClick: onRemove } : undefined}
      onSave={(v) =>
        onSave({
          id: warranty?.id ?? `warranty-${Date.now().toString(36)}`,
          type: v.type,
          provider: v.provider,
          start: v.start,
          length: v.length,
          policy: v.policy,
          terms: v.terms,
          coverage,
          docs,
          files,
          // A link typed but not added yet goes with it
          links: isUrl(link) && !links.includes(link.trim()) ? [...links, link.trim()] : links,
        })
      }
      onCancel={onCancel}
    />
  );
}

/** "2026-12-01" → "Dec 1, 2026" */
const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * Review change: a warranty's details, opened from its row on the Warranty tab: type, provider, status, dates, policy
 * number, coverage and terms, then what goes with it (the appliance's documents, files and web links, which open in a
 * new tab). Edit Warranty opens Add Warranty's form with it filled in, Remove takes it off. The sample warranty that
 * came with the appliance has no Edit or Remove (onEdit / onRemove not given).
 */
export function WarrantyDetailsDialog({
  warranty: w,
  ends,
  active,
  onEdit,
  onRemove,
  onClose,
}: {
  warranty: Warranty;
  /** "Dec 2028", "Never" or "—" */
  ends: string;
  active: boolean;
  onEdit?: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const value = (v: string) => v || <span className="hc-muted">Not added</span>;
  const rows: [string, ReactNode][] = [
    ['Warranty Type', value(w.type)],
    ['Provider', value(w.provider)],
    ['Status', <StatusPill key="s" label={active ? 'Active' : 'Expired'} tone={active ? 'success' : 'neutral'} />],
    ['Start Date', value(w.start ? longDate(w.start) : '')],
    ['Length', value(w.length)],
    ['Ends', value(ends === '—' ? '' : ends)],
    ['Policy or Registration Number', value(w.policy)],
  ];
  const attached = w.docs.length + w.files.length + w.links.length;
  return (
    <FormDialog
      title={`${w.provider} Warranty`}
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
      <dl className="hc-warranty-details">
        {rows.map(([k, v]) => (
          <div key={k} className="hc-warranty-details__row">
            <dt className="hc-small hc-muted">{k}</dt>
            <dd className="hc-medium">{v}</dd>
          </div>
        ))}
        <div className="hc-warranty-details__row hc-warranty-details__row--wide">
          <dt className="hc-small hc-muted">Coverage</dt>
          <dd>
            {w.coverage.length ? (
              <ChipGroup>
                {w.coverage.map((c) => (
                  <span key={c} className="hc-warranty-details__tag hc-small-semibold">
                    {c}
                  </span>
                ))}
              </ChipGroup>
            ) : (
              value('')
            )}
          </dd>
        </div>
        <div className="hc-warranty-details__row hc-warranty-details__row--wide">
          <dt className="hc-small hc-muted">Terms</dt>
          <dd className="hc-medium">{value(w.terms)}</dd>
        </div>
      </dl>
      <section className="hc-warranty-form__group" aria-labelledby="hc-warranty-attached">
        <h3 id="hc-warranty-attached" className="hc-medium-semibold">
          Documents, Files and Links
        </h3>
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
      </section>
    </FormDialog>
  );
}
