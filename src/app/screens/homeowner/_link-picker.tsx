import { useId, useState, type KeyboardEvent } from 'react';
import { titleCase } from '../../format';
import { Icon } from '../../../components/Icon/Icon';
import { linkedLabel, linkKey, type LinkGroup, type LinkTarget } from './_linked-docs';
import './_link-picker.css';

/**
 * Review change: Add Document's Link To: a drop-down that picks any number of the property's rooms, appliances and jobs
 * (grouped, with a search), each picked one shown as a chip under it that × removes. Nothing picked = the whole home.
 * It opens in place (pushing the buttons down) so it isn't cut off by the pop-up. Esc closes the list, not the pop-up.
 * Not a screen.
 */
export function LinkPicker({ groups, value, onChange, what = 'Rooms, Appliances or Projects', none = `the ${linkedLabel([]).toLowerCase()}` }: { groups: LinkGroup[]; value: LinkTarget[]; onChange: (links: LinkTarget[]) => void; /** What can be picked */ what?: string; /** What nothing picked means */ none?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const picked = new Set(value.map(linkKey));
  const toggle = (o: LinkTarget) =>
    onChange(picked.has(linkKey(o)) ? value.filter((l) => linkKey(l) !== linkKey(o)) : [...value, { kind: o.kind, id: o.id, label: o.label, itemId: o.itemId, room: o.room }]);
  const q = query.trim().toLowerCase();
  const shown = groups
    .map((g) => ({ ...g, options: g.options.filter((o) => !q || `${o.label} ${o.sub ?? ''}`.toLowerCase().includes(q)) }))
    .filter((g) => g.options.length);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
    // Enter in the search or on a box picks, it doesn't add the document
    if (e.key === 'Enter' && (e.target as HTMLElement).closest('.hc-link-picker__list')) e.preventDefault();
  };

  return (
    <div className="hc-input hc-select hc-input--medium hc-link-picker" onKeyDown={onKeyDown}>
      <span className="hc-input__label" id={`${id}-label`}>
        Link To
      </span>
      <div className="hc-input__field">
        <button
          type="button"
          className={`hc-input__control hc-select__control hc-link-picker__trigger${value.length ? '' : ' is-empty'}`}
          aria-labelledby={`${id}-label ${id}-value`}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          onClick={() => setOpen((o) => !o)}
        >
          <span id={`${id}-value`}>{value.length ? `${value.length} selected` : what}</span>
        </button>
        <span className="hc-select__chevron" aria-hidden />
      </div>
      {open && (
        <div className="hc-link-picker__list" id={`${id}-list`} role="group" aria-labelledby={`${id}-label`}>
          <label className="hc-link-picker__search">
            <Icon name="search" size={20} />
            <input type="search" placeholder="Search" aria-label={`Search ${what.toLowerCase().replace(/ or /, ' and ')}`} value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
          </label>
          {shown.map((g) => (
            <fieldset key={g.group} className="hc-link-picker__group">
              <legend className="hc-small-semibold hc-muted">{g.group}</legend>
              {g.options.map((o) => (
                <label key={linkKey(o)} className="hc-link-picker__option">
                  <input type="checkbox" checked={picked.has(linkKey(o))} onChange={() => toggle(o)} />
                  <span className="hc-link-picker__text">
                    <span className="hc-medium">{titleCase(o.label)}</span>
                    {o.sub && <span className="hc-small hc-muted">{o.sub}</span>}
                  </span>
                </label>
              ))}
            </fieldset>
          ))}
          {shown.length === 0 && <p className="hc-small hc-muted hc-link-picker__none">{q ? `Nothing matches “${query}”.` : 'Nothing to link here yet.'}</p>}
          <button type="button" className="hc-link-picker__done hc-small-semibold" onClick={() => setOpen(false)}>
            Done
          </button>
        </div>
      )}
      {value.length > 0 ? (
        <ul className="hc-link-picker__chips" aria-label="Linked to">
          {value.map((l) => (
            <li key={linkKey(l)} className="hc-link-picker__chip hc-small">
              {titleCase(l.label)}
              <button type="button" aria-label={`Remove ${l.label}`} onClick={() => toggle(l)}>
                <Icon name="close-small" size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hc-input__helper">Leave empty for {none}. Pick as many as you like.</p>
      )}
    </div>
  );
}
