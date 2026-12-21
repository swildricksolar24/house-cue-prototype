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

/**
 * Review change: Previous and Next by the appliance's name, at the top right next to Ask Agent (they were a bar at the
 * foot): ‹ 2 of 14 ›, each arrow naming the appliance it opens (tooltip and screen readers). Nothing when the list it
 * came from has only this one.
 */
export function ItemSteps({ current, ids, onGo }: { current: string; ids: string[]; onGo: (id: string) => void }) {
  const fresh = useNewUser() === 'homeowner';
  // a new appliance type renames them
  useItemsChanged();
  const at = ids.indexOf(current);
  if (at < 0 || ids.length < 2) return null;
  const prev = at > 0 ? ids[at - 1] : null;
  const next = at < ids.length - 1 ? ids[at + 1] : null;
  const step = (id: string | null, dir: 'Previous' | 'Next') => {
    const name = id ? `${dir}: ${findItem(id, fresh).name}` : `No ${dir.toLowerCase()} appliance`;
    return (
      <button
        type="button"
        className={`hc-item-steps__btn hc-item-steps__btn--${dir.toLowerCase()} hc-focus-ring`}
        disabled={!id}
        aria-label={name}
        title={name}
        onClick={() => id && onGo(id)}
      >
        <Icon name="arrow-back" size={20} />
      </button>
    );
  };
  return (
    <nav className="hc-item-steps" aria-label="Other appliances">
      {step(prev, 'Previous')}
      <span className="hc-small hc-item-steps__count">
        {at + 1} of {ids.length}
      </span>
      {step(next, 'Next')}
    </nav>
  );
}

/** Open Appliance from a page that isn't an Appliances list (the Documents page): goes to the appliance's page */
export function useItemPopup() {
  const navigate = useNavigate();
  return { open: (id: string, tab?: string) => navigate(itemPath(id, { tab })), dialog: null };
}
