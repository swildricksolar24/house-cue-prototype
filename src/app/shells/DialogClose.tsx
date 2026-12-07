import { Icon } from '../../components/Icon/Icon';
import type { KeyboardEvent } from 'react';
import './DialogClose.css';

/**
 * Review change: every modal (dialogs and bottom sheets) has a × in its top-right corner that closes it, the same as
 * Cancel / Esc / a click outside. Put it first inside the panel; the panel becomes the positioning box and the title
 * after it gets room so it doesn't run under the ×.
 */
export function DialogClose({ onClick, label = 'Close' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="hc-dialog-close" aria-label={label} title={label} onClick={onClick}>
      <Icon name="close-small" size={20} />
    </button>
  );
}

/**
 * Review change (accessibility): for a dialog's own element, ref={focusOnMount} with tabIndex={-1} moves keyboard
 * focus into the dialog when it opens, so Esc and Tab work inside it. Stable (module level), so it runs once.
 */
export const focusOnMount = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

/** Review change (accessibility): Enter or Space on a focusable clickable row does what a click does */
export const onActivateKey = (action: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    action();
  }
};
