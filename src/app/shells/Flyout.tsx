import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '../../components/Button/Button';
import { usePrototype } from '../prototype/PrototypeContext';
import './Flyout.css';

/**
 * Review change: a panel that slides in from the right over the page (a sheet on the phone), to look something up without
 * leaving: a pro's profile or a quote in full (_pro-flyout.tsx). With more than one, the round arrows at the top, or ← and →,
 * go through them. `back` puts a way back to the flyout it was opened from in place of the title. Esc, × or a click on the page closes it, and focus goes back to what opened it. `at` counts from 0.
 `head`
 * (a GlanceTitle) pins the record's own name and status there instead; on the phone, or beside a way back, it has a line of its own.
 */
export function Flyout({ label, title, head, at = 0, of = 1, noun, onMove, back, notice, footer, onClose, children }: { label: string; title?: ReactNode; head?: ReactNode; at?: number; of?: number; /** "pro": what the arrows go through */ noun?: string; onMove?: (to: number) => void; /** "My Take": where Back goes */ back?: { to: string; onClick: () => void }; /** What just happened (a Banner), kept in sight above the content */ notice?: ReactNode; footer?: ReactNode; onClose: () => void; children: ReactNode }) {
  const mobile = usePrototype().device === 'mobile';
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);
  // The next one starts at its top
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [at, label]);
  // Its button can go with what it did (Mark Done, Approve): focus stays in the flyout, so Esc and the arrows still work
  useEffect(() => {
    if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
  });
  const move = (by: number) => onMove?.((at + by + of) % of);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return (e.stopPropagation(), onClose());
    if (of > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target as HTMLElement).closest('input, textarea, select')) {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    }
    if (e.key === 'Tab' && panel.current) {
      const els = [...panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input')];
      const i = els.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey ? i <= 0 : i === els.length - 1) (e.preventDefault(), els[e.shiftKey ? els.length - 1 : 0]?.focus());
    }
  };
  // The arrows and × over the name, where there isn't room beside it
  const stack = !!head && (!!back || (mobile && of > 1));
  const headEl = head && <div className="hc-flyout__head">{head}</div>;
  return (
    <div className={`hc-flyout${mobile ? ' hc-flyout--mobile' : ''}`} onKeyDown={onKeyDown}>
      <button type="button" className="hc-flyout__scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={panel} className="hc-flyout__panel" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <div className={`hc-flyout__bar${stack ? ' hc-flyout__bar--stack' : ''}`}>
          {back ? (
            <span className="hc-flyout__back">
              <Button variant="tertiary" size="small" leadingIcon="arrow-back" aria-label={`Back to ${back.to}`} onClick={back.onClick}>
                {mobile ? 'Back' : `Back to ${back.to}`}
              </Button>
            </span>
          ) : head ? (
            !stack && headEl
          ) : (
            <span className="hc-medium-semibold">{title}</span>
          )}
          {of > 1 && (
            <span className="hc-flyout__move">
              <Button variant="secondary" size="small" icon="arrow-back" aria-label={`Previous ${noun ?? ''}`.trim()} title="Previous" onClick={() => move(-1)} />
              <span className="hc-small" aria-live="polite">
                {at + 1} of {of}
              </span>
              <Button variant="secondary" size="small" icon="arrow-back" className="hc-flyout__next" aria-label={`Next ${noun ?? ''}`.trim()} title="Next" onClick={() => move(1)} />
            </span>
          )}
          <Button variant="tertiary" size="small" icon="close-small" aria-label="Close" title="Close" onClick={onClose} />
          {stack && headEl}
        </div>
        {notice && <div className="hc-flyout__notice">{notice}</div>}
        <div ref={body} className="hc-flyout__body">
          {children}
        </div>
        {footer && <div className="hc-flyout__foot">{footer}</div>}
      </div>
    </div>
  );
}
