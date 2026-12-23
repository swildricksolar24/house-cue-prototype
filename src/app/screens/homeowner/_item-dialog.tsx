import { useNavigate } from 'react-router-dom';
import { useNewUser } from '../../prototype/newUser';
import { itemPath } from './_home-links';
import { findItem, useItemsChanged } from './_items';
import { RecordSteps } from './_record-steps';

/**
 * Review change: an appliance is its own page now (C23, under the property: _home-links.ts itemPath), not a pop-up over
 * the list, so its sections can grow. Rule: anything with sections of its own is a page; pop-ups are for quick things.
 * This file keeps the pieces the pop-up had: Previous and Next (ItemSteps), and useItemPopup for the pages that opened it.
 */

/** Previous and Next at the top right of an appliance's page (_record-steps.tsx) */
export function ItemSteps({ current, ids, onGo }: { current: string; ids: string[]; onGo: (id: string) => void }) {
  const fresh = useNewUser() === 'homeowner';
  // a new appliance type renames them
  useItemsChanged();
  return <RecordSteps noun="appliance" current={current} records={ids.map((id) => ({ id, name: findItem(id, fresh).name }))} onGo={onGo} />;
}

/** Open Appliance from a page that isn't an Appliances list (the Documents page): goes to the appliance's page */
export function useItemPopup() {
  const navigate = useNavigate();
  return { open: (id: string, tab?: string) => navigate(itemPath(id, { tab })), dialog: null };
}
