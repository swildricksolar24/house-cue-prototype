import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import type { PlanStep } from '../homeowner/_project-state';
import { ProCard } from './_pro-signup';
import './_pro-plan.css';

/** Review change (the plan both sides share): the pro's lists, the same on a job (_pro-live-job.tsx) and a template (_pro-templates.tsx) */

export const BEFORE = 'Before the Visit';
export const AFTER = 'After the Work';
export const whenText = (w: PlanStep['when']) => (w === 'before' ? BEFORE : AFTER);
export const whenOf = (v: string): PlanStep['when'] => (v === AFTER ? 'after' : 'before');

/** How long after the first visit another one is */
export const AFTER_DAYS: [string, number][] = [
  ['1 Day After the First', 1],
  ['2 Days After the First', 2],
  ['3 Days After the First', 3],
  ['1 Week After the First', 7],
  ['2 Weeks After the First', 14],
];
export const afterText = (n: number) => AFTER_DAYS.find(([, d]) => d === n)?.[0] ?? `${n} Days After the First`;
export const afterOf = (v: string) => AFTER_DAYS.find(([t]) => t === v)?.[1] ?? (Number.parseInt(v, 10) || 1);

/** What each list asks for */
export const LIST_FORMS = {
  step: {
    noun: 'Step',
    fields: [
      { key: 'text', label: 'What you’ll do', missingText: 'Say what you’ll do.', field: { kind: 'text', placeholder: 'e.g. Pick up the new valve' } },
      { key: 'when', label: 'When', field: { kind: 'select', options: [BEFORE, AFTER] } },
    ],
  },
  prep: {
    noun: 'Thing to Get Ready',
    fields: [
      { key: 'text', label: 'What they should do', missingText: 'Say what they should do.', field: { kind: 'text', placeholder: 'e.g. Leave the side gate unlocked' } },
      { key: 'why', label: 'Why it helps', optional: true, field: { kind: 'text', placeholder: 'e.g. The hose drains to the yard' } },
    ],
  },
  visit: {
    noun: 'Visit',
    fields: [
      { key: 'text', label: 'What it’s for', missingText: 'Say what the visit is for.', field: { kind: 'text', placeholder: 'e.g. Second coat of paint' } },
      { key: 'when', label: 'When', field: { kind: 'select', options: AFTER_DAYS.map(([t]) => t) } },
    ],
  },
  work: { noun: 'Work Item', fields: [{ key: 'text', label: 'What you’ll do', missingText: 'Say what you’ll do.', field: { kind: 'text', placeholder: 'e.g. Test the relief valve' } }] },
} satisfies Record<string, { noun: string; fields: FormDialogField[] }>;
export type ListKind = keyof typeof LIST_FORMS;
export type ListValues = { text: string; why: string; when: string };

/** Add or change one row; `note`: a line under the title */
export function ListDialog({ kind, values, note, afterOnly, onSave, onCancel }: { kind: ListKind; /** Work has started, so a step can only be for after it */ afterOnly?: boolean; /** Unset: a new one */ values?: Partial<ListValues>; note?: string; onSave: (v: ListValues) => void; onCancel: () => void }) {
  const { noun, fields } = LIST_FORMS[kind];
  const start = kind === 'visit' ? AFTER_DAYS[0][0] : afterOnly ? AFTER : BEFORE;
  return (
    <FormDialog
      title={`${values ? 'Edit' : 'Add'} ${noun}`}
      description={note}
      fields={afterOnly ? fields.filter((f) => f.key !== 'when') : fields}
      values={{ text: '', why: '', when: start, ...values }}
      submitLabel={values ? 'Save' : 'Add'}
      onSave={(v) => onSave({ text: v.text.trim(), why: (v.why ?? '').trim(), when: afterOnly ? AFTER : (v.when ?? start) })}
      onCancel={onCancel}
    />
  );
}

/** Move up, edit and remove, for a row that's the pro's own */
export function RowTools({ text, onUp, onEdit, onRemove }: { text: string; onUp?: () => void; onEdit: () => void; onRemove: () => void }) {
  return (
    <span className="hc-plan-tools">
      {onUp && <Button variant="tertiary" size="small" icon="arrow-back" className="hc-plan-up" aria-label={`Move up: ${text}`} title="Move Up" onClick={onUp} />}
      <Button variant="tertiary" size="small" icon="edit" aria-label={`Edit: ${text}`} title="Edit" onClick={onEdit} />
      <Button variant="tertiary" size="small" icon="delete" aria-label={`Remove: ${text}`} title="Remove" onClick={onRemove} />
    </span>
  );
}

export type ListRow = { id: string; text: string; sub?: string; icon?: ReactNode; /** Beside it, before the tools */ tail?: ReactNode; /** Its own tools: unset on one that can't change */ edit?: { values: Partial<ListValues>; onSave: (v: ListValues) => void; onRemove: () => void; onUp?: () => void } };

/** A card with one list: Add at the top right, and each row with its tools */
export function ListCard({ title, intro, kind, rows, empty, addNote, onAdd, after }: { title: string; intro?: ReactNode; kind: ListKind; rows: ListRow[]; empty: string; addNote?: string; /** Unset: nothing more can be added */ onAdd?: (v: ListValues) => void; after?: ReactNode }) {
  const [open, setOpen] = useState<'new' | string | null>(null);
  const editing = rows.find((r) => r.id === open)?.edit;
  return (
    <ProCard
      title={title}
      aside={
        onAdd && (
          <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setOpen('new')}>
            Add {kind === 'step' ? 'Step' : kind === 'visit' ? 'Visit' : 'Item'}
          </Button>
        )
      }
    >
      {intro && <p className="hc-small hc-muted">{intro}</p>}
      {rows.length ? (
        <ol className="hc-live-items">
          {rows.map((r) => (
            <li key={r.id}>
              {r.icon ?? <Icon name="checklist" size={20} />}
              <div>
                <p className="hc-medium">{r.text}</p>
                {r.sub && <p className="hc-small hc-muted">{r.sub}</p>}
              </div>
              {r.tail}
              {r.edit && <RowTools text={r.text} onUp={r.edit.onUp} onEdit={() => setOpen(r.id)} onRemove={r.edit.onRemove} />}
            </li>
          ))}
        </ol>
      ) : (
        <p className="hc-medium">{empty}</p>
      )}
      {after}
      {open === 'new' && onAdd && <ListDialog kind={kind} note={addNote} onSave={(v) => (onAdd(v), setOpen(null))} onCancel={() => setOpen(null)} />}
      {editing && <ListDialog kind={kind} values={editing.values} onSave={(v) => (editing.onSave(v), setOpen(null))} onCancel={() => setOpen(null)} />}
    </ProCard>
  );
}
