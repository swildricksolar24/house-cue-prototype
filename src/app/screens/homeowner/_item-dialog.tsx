import { useNavigate } from 'react-router-dom';
import { Icon } from '../../../components/Icon/Icon';
import { useNewUser } from '../../prototype/newUser';
import { itemPath } from './_home-links';
import { findItem, useItemsChanged } from './_items';
import './_item-dialog.css';

/**
 * Review change: an appliance is its own page now (C23, under the property: _home-links.ts itemPath), not a pop-up over
 * the list, so its sections can grow. Rule: anything with sections of its own is a page; pop-ups are for quick things.
 * This file keeps the pieces the pop-up had: Previous and Next (ItemSteps), and useItemPopup for the pages that opened it.
 */

/** Review change: Previous and Next at the foot of an appliance's page, named for the appliance they open */
export function ItemSteps({ current, ids, onGo }: { current: string; ids: string[]; onGo: (id: string) => void }) {
  const fresh = useNewUser() === 'homeowner';
  // a new appliance type renames them
  useItemsChanged();
  const at = ids.indexOf(current);
  if (at < 0 || ids.length < 2) return null;
  const prev = at > 0 ? ids[at - 1] : null;
  const next = at < ids.length - 1 ? ids[at + 1] : null;
  return (
    <nav className="hc-item-dialog__nav hc-item-steps" aria-label="Other appliances">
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
}

/** Open Appliance from a page that isn't an Appliances list (the Documents page): goes to the appliance's page */
export function useItemPopup() {
  const navigate = useNavigate();
  return { open: (id: string, tab?: string) => navigate(itemPath(id, { tab })), dialog: null };
}
