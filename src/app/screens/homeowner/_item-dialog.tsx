import { useEffect, type KeyboardEvent } from 'react';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose, focusOnMount } from '../../shells/DialogClose';
import { Embedded } from '../../shells/Embedded';
import { Icon } from '../../../components/Icon/Icon';
import { useNewUser } from '../../prototype/newUser';
import { findItem, useItemsChanged } from './_items';
import SystemDetail from './C23-system-detail';
import './_item-dialog.css';

/**
 * Review change: an appliance opens as a pop-up on My Home's Appliances tab (?item=<id>, _home-links.ts), not as a page
 * under the Dashboard: the item page (C23) itself, shown inside the pop-up (Embedded), so its details, editing, tabs and
 * Add a document all work as before. × , Esc or a click outside closes it.
 */
type ItemDialogProps = {
  onClose: () => void;
  /** Review change: the item showing, and the list it was opened from (in its order), for Previous and Next */
  current?: string;
  ids?: string[];
  onGo?: (id: string) => void;
};

export function ItemDialog({ onClose, current, ids = [], onGo }: ItemDialogProps) {
  const { device } = usePrototype();
  const fresh = useNewUser() === 'homeowner';
  // a new appliance type renames Previous and Next
  useItemsChanged();
  const at = current ? ids.indexOf(current) : -1;
  const prev = at > 0 ? ids[at - 1] : null;
  const next = at >= 0 && at < ids.length - 1 ? ids[at + 1] : null;
  // Review change: Previous and Next at the foot of the pop-up, named for the appliance they open
  const nav = onGo && at >= 0 && ids.length > 1 && (
    <nav className="hc-item-dialog__nav" aria-label="Other appliances">
      <button type="button" className="hc-item-dialog__step hc-focus-ring" disabled={!prev} onClick={() => prev && onGo(prev)}>
        <Icon name="arrow-back" size={20} />
        <span className="hc-item-dialog__step-text">{prev ? findItem(prev, fresh).name : 'Previous'}</span>
      </button>
      <span className="hc-small hc-muted">
        {at + 1} of {ids.length}
      </span>
      <button type="button" className="hc-item-dialog__step hc-item-dialog__step--next hc-focus-ring" disabled={!next} onClick={() => next && onGo(next)}>
        <span className="hc-item-dialog__step-text">{next ? findItem(next, fresh).name : 'Next'}</span>
        <Icon name="arrow-back" size={20} />
      </button>
    </nav>
  );
  // The page behind doesn't scroll while it's open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  const onKeyDown = (e: KeyboardEvent) => {
    // A dialog opened inside it (Add a document) handles its own Esc first
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.stopPropagation();
      onClose();
    }
  };
  return (
    <div className={`hc-edit-dialog hc-edit-dialog--${device} hc-item-dialog`} onKeyDown={onKeyDown}>
      <button type="button" className="hc-edit-dialog__scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={focusOnMount} tabIndex={-1} className="hc-edit-dialog__panel hc-item-dialog__panel" role="dialog" aria-modal="true" aria-labelledby="hc-item-dialog-title">
        {device === 'mobile' && <span className="hc-edit-dialog__grabber" aria-hidden />}
        <DialogClose onClick={onClose} />
        {/* key: another appliance starts on its own Overview */}
        <Embedded key={current}>
          <SystemDetail variant="" />
        </Embedded>
        {nav}
      </div>
    </div>
  );
}
