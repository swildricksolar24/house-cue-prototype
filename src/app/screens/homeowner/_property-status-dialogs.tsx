import { FormDialog } from '../../shells/EditDialog';
import { logActivity } from '../../prototype/activityLog';
import { removeHome, setHomeInactive, type InactiveInfo, type InactiveReason } from '../../prototype/properties';
import { endAllTenants, tenantsOf } from '../../prototype/rentals';

/**
 * Review change: the confirmations for Mark as Inactive and Remove Property, for one property (its Details tab) or many
 * at once (the Properties table's bulk actions). Not a screen.
 */
export type StatusTarget = { id: string; name: string; address: string };

/** "2218 W Palm Ln", "2218 W Palm Ln and 5530 E Saguaro Dr", "A, B and C" */
const names = (list: StatusTarget[]) =>
  list.length === 1 ? list[0].name : `${list.slice(0, -1).map((p) => p.name).join(', ')} and ${list[list.length - 1].name}`;
const what = (list: StatusTarget[]) => (list.length === 1 ? list[0].name : `${list.length} properties`);

/** Review change: a rental's tenants lose access when it's made inactive or removed: " Jennifer Parker loses access." */
function tenantNote(fresh: boolean, list: StatusTarget[]) {
  const people = list.flatMap((t) => tenantsOf(fresh, t.id).map((x) => x.name));
  return people.length ? ` Tenants lose access: ${people.join(', ')}.` : '';
}

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Why a property is inactive, e.g. "Sold", or what was typed for Other */
export const inactiveLabel = (i: InactiveInfo) => (i.reason === 'Other' && i.note ? i.note : i.reason);

/** Mark as Inactive: why (Sold, No longer managing, Other), then each one is marked with that reason and today's date */
export function InactiveDialog({ fresh, targets, onDone, onCancel }: { fresh: boolean; targets: StatusTarget[]; onDone: () => void; onCancel: () => void }) {
  const many = targets.length > 1;
  return (
    <FormDialog
      title={`Mark ${what(targets)} as inactive?`}
      description={`${many ? `${names(targets)}: for homes` : 'For a home'} you’ve sold or no longer manage. ${many ? 'Their' : 'Its'} records are kept and you can still add documents. The agent, reminders and upkeep stop for ${many ? 'them' : 'it'}, and ${many ? 'they' : 'it'} no longer ${many ? 'count' : 'counts'} toward your plan from your next bill. You can reactivate ${many ? 'them' : 'it'} at any time from Properties.${tenantNote(fresh, targets)}`}
      fields={[{ key: 'reason', label: 'Why Is It Inactive?', field: { kind: 'select', options: ['Sold', 'No longer managing', 'Other'] } }]}
      values={{ reason: '' }}
      submitLabel="Mark as Inactive"
      countsAsEdit={false}
      // Review change: the wide pop-up, so the names and the explanation fit without crowding
      width="wide"
      onSave={(v) => {
        const known = (['Sold', 'No longer managing'] as InactiveReason[]).includes(v.reason as InactiveReason);
        const info: InactiveInfo = { reason: known ? (v.reason as InactiveReason) : 'Other', ...(known ? {} : { note: v.reason }), since: today() };
        for (const t of targets) {
          setHomeInactive(fresh, t.id, info);
          endAllTenants(fresh, t.id);
          logActivity({ category: 'home', title: 'Marked a property inactive', detail: `${inactiveLabel(info)} · ${t.address}` });
        }
        onDone();
      }}
      onCancel={onCancel}
    />
  );
}

/** Remove Property: can't be undone; Make Inactive Instead when they're all active */
export function RemoveDialog({
  fresh,
  targets,
  onDone,
  onCancel,
  onInactiveInstead,
}: {
  fresh: boolean;
  targets: StatusTarget[];
  onDone: () => void;
  onCancel: () => void;
  /** Offered when every one of them is still active */
  onInactiveInstead?: () => void;
}) {
  const many = targets.length > 1;
  return (
    <FormDialog
      title={`Remove ${what(targets)}?`}
      description={`This can’t be undone. ${many ? `${names(targets)} and everything in them come` : 'The property and everything in it come'} off your account: rooms, appliances, documents, plan and projects. To have ${many ? 'one' : 'it'} in HouseCue again, you’d add it as a new property.${tenantNote(fresh, targets)}`}
      fields={[]}
      values={{}}
      submitLabel={many ? `Remove ${targets.length} Properties` : 'Remove Property'}
      submitVariant="destructive"
      countsAsEdit={false}
      // Review change: the wide pop-up, so the names and the explanation fit without crowding
      width="wide"
      onSave={() => {
        for (const t of targets) {
          endAllTenants(fresh, t.id);
          removeHome(fresh, t.id);
          logActivity({ category: 'home', title: 'Removed a property', detail: t.address });
        }
        onDone();
      }}
      onCancel={onCancel}
      extraAction={onInactiveInstead && { label: 'Make Inactive Instead', variant: 'secondary', onClick: onInactiveInstead }}
    />
  );
}

/** Reactivate: no confirmation (nothing is lost) */
export function reactivateHomes(fresh: boolean, targets: StatusTarget[]) {
  for (const t of targets) {
    setHomeInactive(fresh, t.id, null);
    logActivity({ category: 'home', title: 'Reactivated a property', detail: `${t.name} · ${t.address}` });
  }
}
