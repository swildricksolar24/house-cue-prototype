import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../Icon/Icon';
import { RequiredMark } from '../Input/Input';
import '../Input/Input.css';
import '../Select/Select.css';
import './ComboBox.css';

export type ComboBoxOption = { value: string; label: string; /** A second line under the label (a project's pro and status) */ detail?: string };

export type ComboBoxProps = {
  label: ReactNode;
  hideLabel?: boolean;
  required?: boolean;
  options: ComboBoxOption[];
  /** The chosen option's value, or '' for none */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Shown (muted) while nothing is chosen */
  placeholder?: string;
  /** In the search box */
  searchPlaceholder?: string;
  /** A first row that clears the choice (e.g. "None"); leave out when a choice is required */
  noneLabel?: string;
  helper?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  /** The list opens in the page's flow under the field, pushing what follows down (in a pop-up, so it isn't cut off) */
  inline?: boolean;
  /** Open as soon as it shows (a field just added to a form) */
  defaultOpen?: boolean;
  className?: string;
};

/**
 * HC/ComboBox (review change; no Figma component yet) — HC/Select's field, opening a search box over the options: type to
 * narrow them (name or second line), ↑↓ to move, Enter to pick, Esc to close. For lists too long to scan (projects,
 * appliances). Built on the ARIA combobox pattern: the search box owns a listbox, the active row via aria-activedescendant.
 */
export function ComboBox({
  label,
  hideLabel = false,
  required = false,
  options,
  value = '',
  onValueChange,
  placeholder = 'Choose…',
  searchPlaceholder = 'Search',
  noneLabel,
  helper,
  error,
  disabled,
  inline = false,
  defaultOpen = false,
  className,
}: ComboBoxProps) {
  const id = useId();
  const fieldId = `hc-combo-${id}`;
  const listId = `${fieldId}-list`;
  const helperId = helper ? `${fieldId}-helper` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = q ? options.filter((o) => `${o.label} ${o.detail ?? ''}`.toLowerCase().includes(q)) : options;
    return noneLabel && !q ? [{ value: '', label: noneLabel }, ...found] : found;
  }, [options, query, noneLabel]);
  const chosen = options.find((o) => o.value === value);

  // Opening: the search box takes focus, on the chosen row; inline, the list comes into view
  useEffect(() => {
    if (!open) return;
    setQuery('');
    const at = Math.max(0, (noneLabel ? [{ value: '' }, ...options] : options).findIndex((o) => o.value === value));
    setActive(at);
    search.current?.focus();
    if (inline) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      root.current?.querySelector('.hc-combo__panel')?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // Close on a click outside
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  // Keep the active row in view
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const pick = (v: string) => {
    onValueChange?.(v);
    close();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => Math.min(rows.length - 1, a + 1)));
    else if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
    else if (e.key === 'Home') (e.preventDefault(), setActive(0));
    else if (e.key === 'End') (e.preventDefault(), setActive(rows.length - 1));
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (rows[active]) pick(rows[active].value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') setOpen(false);
  };

  const classes = ['hc-input', 'hc-select', 'hc-input--medium', 'hc-combo', inline && 'hc-combo--inline', !chosen && 'hc-select--placeholder', error && 'hc-input--error', disabled && 'hc-input--disabled', className]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} ref={root}>
      <label htmlFor={fieldId} className={hideLabel ? 'hc-input__label hc-input__label--hidden' : 'hc-input__label'}>
        {label}
        {required && <RequiredMark />}
      </label>
      <button
        ref={trigger}
        id={fieldId}
        type="button"
        className="hc-input__field hc-combo__field"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errorId, helperId].filter(Boolean).join(' ') || undefined}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="hc-combo__value">{chosen ? chosen.label : value === '' && noneLabel ? noneLabel : placeholder}</span>
        <span className="hc-select__chevron" aria-hidden />
      </button>
      {open && (
        <div className="hc-combo__panel">
          <div className="hc-combo__search">
            <Icon name="search" size={16} />
            <input
              ref={search}
              type="text"
              role="combobox"
              aria-label={`Search ${typeof label === 'string' ? label.toLowerCase() : ''}`.trim()}
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => (setQuery(e.target.value), setActive(0))}
              onKeyDown={onKeyDown}
            />
          </div>
          <ul ref={list} id={listId} role="listbox" className="hc-combo__list" aria-label={typeof label === 'string' ? label : undefined}>
            {rows.map((o, i) => (
              <li
                key={o.value || '__none'}
                id={`${listId}-${i}`}
                data-i={i}
                role="option"
                aria-selected={o.value === value}
                className={['hc-combo__option', i === active && 'is-active', o.value === value && 'is-chosen'].filter(Boolean).join(' ')}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActive(i)}
                onClick={() => pick(o.value)}
              >
                <span className="hc-combo__option-text">
                  <span className={o.value === '' ? 'hc-combo__option-label hc-muted' : 'hc-combo__option-label'}>{o.label}</span>
                  {'detail' in o && o.detail && <span className="hc-combo__option-detail">{o.detail}</span>}
                </span>
                {o.value === value && <Icon name="check" size={16} />}
              </li>
            ))}
            {rows.length === 0 && <li className="hc-combo__empty">No matches for “{query.trim()}”</li>}
          </ul>
        </div>
      )}
      {helper && !error && (
        <p id={helperId} className="hc-input__helper">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} className="hc-input__error">
          {error}
        </p>
      )}
    </div>
  );
}
