import { Button } from '../../../components/Button/Button';
import type { PortfolioProperty, PropertyTenant } from '../../data/sample';
import { unitPlace } from '../../messages/rentalSample';
import { currentViewer, messageTenant } from '../../messages/viewer';

/** A tenant's Message button on the landlord's property and unit pages: their chat, docked on the page. Not a screen. */
export function MessageTenant({ property: p, tenant: t }: { property: PortfolioProperty; tenant: PropertyTenant }) {
  return (
    <div>
      <Button size="small" variant="secondary" leadingIcon="chat" onClick={() => messageTenant(currentViewer(), { id: t.id, name: t.name, place: unitPlace(p.short, t.unit) })}>
        Message {t.name.split(' ')[0]}
      </Button>
    </div>
  );
}
