import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../components/Icon/Icon';
import { DialogClose } from './DialogClose';
import './SectionSwitcher.css';

/** A chevron (there's no chevron in the HC icon set yet) */
function Chevron({ dir, small }: { dir: 'left' | 'right' | 'down'; small?: boolean }) {
  const d = dir === 'left' ? 'M15 5l-7 7 7 7' : dir === 'right' ? 'M9 5l7 7-7 7' : 'M5 9l7 7 7-7';
  const size = small ? 16 : 20;
  return (
    <svg className={`hc-tabswitch__chev hc-tabswitch__chev--${dir}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export type SwitcherSection = { id: string; label: string; count?: number | string; /** After the label, e.g. Live Data's dot */ extra?: ReactNode };

/**
 * Review change: on the phone a page's sections (a property, a room, an appliance, a task, a unit, Settings, My Pros)
 * are one bar under the title instead of a row of tabs scrolling off the screen: the section you're on, with its count
 * and where it sits (3 of 6), between ‹ and › that step to the previous and next one. Tapping the name opens a sheet
 * listing every section with its count, the current one marked. It sticks under the app bar like the tabs did (shells.css).
 * The web keeps the tabs.
 */
export function SectionSwitcher({ sections, current, onPick, label, panelId }: { sections: SwitcherSection[]; current: string; onPick: (id: string) => void; label: string; panelId?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const i = Math.max(0, sections.findIndex((s) => s.id === current));
  const s = sections[i];
  const prev = sections[i - 1];
  const next = sections[i + 1];
  const shown = (c: SwitcherSection['count']) => c !== undefined && (typeof c === 'string' || c > 0);
  return (
    <div ref={root} className="hc-c79-tabs hc-tabswitch" role="group" aria-label={label}>
      <button type="button" className="hc-tabswitch__step hc-focus-ring" disabled={!prev} aria-label={prev ? `Previous: ${prev.label}` : 'No previous section'} onClick={() => prev && onPick(prev.id)}>
        <Chevron dir="left" />
      </button>
      <button type="button" className="hc-tabswitch__name hc-focus-ring" aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(true)}>
        <span className="hc-tabswitch__title">
          <span className="hc-medium-semibold hc-tabswitch__label">{s?.label}</span>
          {s && shown(s.count) && <span className="hc-c79-tab__count hc-tabswitch__count">{s.count}</span>}
          {s?.extra}
        </span>
        <span className="hc-small hc-muted hc-tabswitch__pos">
          {i + 1} of {sections.length}
        </span>
        <Chevron dir="down" small />
      </button>
      <button type="button" className="hc-tabswitch__step hc-focus-ring" disabled={!next} aria-label={next ? `Next: ${next.label}` : 'No next section'} onClick={() => next && onPick(next.id)}>
        <Chevron dir="right" />
      </button>
      {/* The sheet goes on the phone frame, over the agent icon and the tab bar (the page's body is under them) */}
      {open &&
        createPortal(
          <SectionSheet sections={sections} current={s?.id} label={label} onPick={(id) => (setOpen(false), onPick(id), root.current?.querySelector<HTMLElement>('.hc-tabswitch__name')?.focus())} onClose={() => (setOpen(false), root.current?.querySelector<HTMLElement>('.hc-tabswitch__name')?.focus())} shown={shown} />,
          root.current?.closest('.hc-mobile-shell') ?? document.body,
        )}
    </div>
  );
}

function SectionSheet({ sections, current, label, onPick, onClose, shown }: { sections: SwitcherSection[]; current?: string; label: string; onPick: (id: string) => void; onClose: () => void; shown: (c: SwitcherSection['count']) => boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  }, []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
    }
    if (e.key === 'Tab' && panel.current) {
      const els = [...panel.current.querySelectorAll<HTMLElement>('button')];
      const at = els.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && at <= 0) (e.preventDefault(), els[els.length - 1]?.focus());
      else if (!e.shiftKey && at === els.length - 1) (e.preventDefault(), els[0]?.focus());
    }
  };
  return (
    <div className="hc-edit-dialog hc-edit-dialog--mobile hc-tabsheet" onKeyDown={onKeyDown}>
      <button type="button" className="hc-edit-dialog__scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={panel} className="hc-edit-dialog__panel" role="dialog" aria-modal="true" aria-labelledby="hc-tabsheet-title">
        <span className="hc-edit-dialog__grabber" aria-hidden />
        <DialogClose onClick={onClose} />
        <h2 id="hc-tabsheet-title" className="hc-h4">
          {label}
        </h2>
        <ul className="hc-tabsheet__list">
          {sections.map((x) => (
            <li key={x.id}>
              <button type="button" className={x.id === current ? 'hc-tabsheet__item is-current hc-focus-ring' : 'hc-tabsheet__item hc-focus-ring'} aria-current={x.id === current ? 'true' : undefined} onClick={() => onPick(x.id)}>
                <span className="hc-tabsheet__label">
                  {x.label}
                  {x.extra}
                </span>
                {shown(x.count) && <span className="hc-c79-tab__count">{x.count}</span>}
                {x.id === current && <Icon name="check" size={20} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
