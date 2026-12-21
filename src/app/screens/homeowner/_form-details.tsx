import { useEffect, useState, type ReactNode } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { ComboBox, type ComboBoxOption } from '../../../components/ComboBox/ComboBox';
import { Icon } from '../../../components/Icon/Icon';
import './_task-fields.css';

/**
 * Review change (simpler forms): the "Add Details (optional)" pattern shared by Add / Edit Task and Edit Project. A form
 * keeps the details it has opened in a hidden `more` value (a comma list of keys). Each detail's field shows once
 * opened (showIf `isOpen`), wrapped in `Block`, which has Remove at the end of its label row: the value goes back to
 * its `cleared` one, the field closes and its chip comes back, focused. `Chips` is the row of + chips for the rest.
 */
export type DetailDef<K extends string> = { key: K; label: string; /** What the value goes back to on Remove */ cleared: string };
export type Setter = ((key: string, v: string) => void) | undefined;

export const openList = (v: Record<string, string>) => (v.more || '').split(',').filter(Boolean);

/** The detail whose chip was just tapped: a list picker opens straight away (not when a form opens with it) */
let justOpened: string | null = null;
export function useJustOpened(k: string) {
  const [open] = useState(() => justOpened === k);
  useEffect(() => {
    if (justOpened === k) justOpened = null;
  }, [k]);
  return open;
}

export function makeDetails<K extends string>(defs: DetailDef<K>[]) {
  const isOpen = (v: Record<string, string>, k: K) => openList(v).includes(k);
  /** The keys of the details whose values aren't their cleared ones (a form being edited opens those) */
  const used = (has: Partial<Record<K, boolean>>) => defs.filter((d) => has[d.key]).map((d) => d.key).join(',');

  function Block({ k, label, values, set, fixed, children }: { k: K; label?: string; values: Record<string, string>; set: Setter; fixed?: boolean; children: ReactNode }) {
    const def = defs.find((d) => d.key === k)!;
    const remove = () => {
      if (!set) return;
      set(k, def.cleared);
      set('more', openList(values).filter((x) => x !== k).join(','));
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`.hc-task-detail-chip[data-detail="${k}"]`)?.focus()));
    };
    return (
      <div className="hc-task-detail">
        {label && <span className="hc-input__label">{label}</span>}
        {!fixed && (
          <button type="button" className="hc-task-detail__remove hc-focus-ring" onClick={remove} aria-label={`Remove ${def.label}`}>
            <Icon name="close" size={16} />
            Remove
          </button>
        )}
        {children}
      </div>
    );
  }

  /** The + chips for the details not opened yet; `hide` leaves some out (e.g. Reminder until there's a date) */
  function Chips({ values, onChange, hide }: { values: Record<string, string>; onChange: (v: string) => void; hide?: (k: K) => boolean }) {
    const left = defs.filter((d) => !isOpen(values, d.key) && !hide?.(d.key));
    if (!left.length) return null;
    return (
      <div className="hc-task-field">
        <span className="hc-input__label">
          Add Details <span className="hc-muted hc-small">(optional)</span>
        </span>
        <ChipGroup className="hc-task-chips" aria-label="Add details">
          {left.map((d) => (
            <Chip key={d.key} size="small" className="hc-task-detail-chip" data-detail={d.key} onClick={() => ((justOpened = d.key), onChange([...openList(values), d.key].join(',')))}>
              <Icon name="plus" size={16} />
              {d.label}
            </Chip>
          ))}
        </ChipGroup>
      </div>
    );
  }

  return { defs, isOpen, used, Block, Chips };
}

/** A long list (an appliance, a project): a search box over it, open at once when its chip was just tapped */
export function ListPicker({ k, label, options, value, onChange, error, required, search, empty }: { k: string; label: string; options: ComboBoxOption[]; value: string; onChange: (v: string) => void; error?: string; required?: boolean; search: string; empty?: string }) {
  const open = useJustOpened(k);
  return (
    <ComboBox
      label={label}
      inline
      defaultOpen={open}
      required={required}
      noneLabel={required ? undefined : 'None'}
      placeholder={required ? 'Choose one' : 'None'}
      searchPlaceholder={search}
      options={options}
      value={value === 'None' ? '' : value}
      onValueChange={onChange}
      error={error}
      helper={options.length === 0 ? (empty ?? `No ${label.toLowerCase()}s yet`) : undefined}
    />
  );
}
