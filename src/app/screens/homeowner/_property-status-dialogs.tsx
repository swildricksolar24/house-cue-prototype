import { FormDialog } from '../../shells/EditDialog';
import { logActivity } from '../../prototype/activityLog';
import { loadInactiveHomes, removeHome, setHomeInactive, type InactiveInfo, type InactiveReason } from '../../prototype/properties';
import { endAllTenants, tenantsOf } from '../../prototype/rentals';
import { getPeople, removeAllPeople } from '../../prototype/propertyPeople';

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
  const people = list.flatMap((t) => [...getPeople(fresh, t.id).map((p) => `${p.name} ${p.lastName}`), ...tenantsOf(fresh, t.id).map((x) => x.name)]);
  return people.length ? ` Everyone it’s shared with loses access: ${people.join(', ')}.` : '';
}

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Why a property is inactive, e.g. "Sold", or what was typed for Other */
export const inactiveLabel = (i: InactiveInfo) =>
  i.sale ? (i.sale.status === 'pending' ? 'Sale pending' : `Transferred to ${i.sale.buyer}`) : i.reason === 'Other' && i.note ? i.note : i.reason;

/** Mark as Inactive: why (No longer managing, Other; review change: a sale has its own flow, Sell This Property), then
 *  each one is marked with that reason and today's date */
export function InactiveDialog({ fresh, targets, onDone, onCancel }: { fresh: boolean; targets: StatusTarget[]; onDone: () => void; onCancel: () => void }) {
  const many = targets.length > 1;
  return (
    <FormDialog
      title={`Mark ${what(targets)} as inactive?`}
      description={`${many ? `${names(targets)}: for homes` : 'For a home'} you no longer manage (selling one? Use Sell This Property on its Details tab, which hands it to the buyer). ${many ? 'Their' : 'Its'} records are kept and you can still add documents. The agent, reminders and upkeep stop for ${many ? 'them' : 'it'}, and ${many ? 'they' : 'it'} no longer ${many ? 'count' : 'counts'} toward your plan from your next bill. You can reactivate ${many ? 'them' : 'it'} at any time from Properties.${tenantNote(fresh, targets)}`}
      fields={[{ key: 'reason', label: 'Why Is It Inactive?', field: { kind: 'select', options: ['No longer managing', 'Other'] } }]}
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
          removeAllPeople(fresh, t.id);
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
          removeAllPeople(fresh, t.id);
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
  const all = loadInactiveHomes(fresh);
  // A property that was transferred to its buyer can't come back
  for (const t of targets.filter((x) => all[x.id]?.sale?.status !== 'transferred')) {
    setHomeInactive(fresh, t.id, null);
    logActivity({ category: 'home', title: 'Reactivated a property', detail: `${t.name} · ${t.address}` });
  }
}

/**
 * Review change: Leave This Property, on a property shared with you (a co-owner, caregiver or property manager): it
 * comes off your list and you lose access; to come back you'd need a new invite. The owner is told.
 */
export function LeaveDialog({ fresh, target, role, onDone, onCancel }: { fresh: boolean; target: StatusTarget; role: string; onDone: () => void; onCancel: () => void }) {
  return (
    <FormDialog
      title="Leave this property?"
      description={`You’re a ${role.toLowerCase()} at ${target.address}. Once you leave, you can’t see it or help with it in HouseCue, and its owner is told. To come back, you’d need a new invite.`}
      fields={[]}
      values={{}}
      submitLabel="Leave Property"
      submitVariant="destructive"
      countsAsEdit={false}
      width="wide"
      onSave={() => {
        removeHome(fresh, target.id);
        logActivity({ category: 'home', title: 'Left a shared property', detail: target.address });
        onDone();
      }}
      onCancel={onCancel}
    />
  );
}

/** Review change: Sell This Property (Details tab): who's buying, then the property is a pending sale (properties.ts SaleInfo) */
const SHARE_REPORT = 'Share it with the buyer';
export function SellDialog({ fresh, target, onDone, onCancel }: { fresh: boolean; target: StatusTarget; onDone: () => void; onCancel: () => void }) {
  return (
    <FormDialog
      title={`Sell ${target.name}`}
      description={`We’ll invite the buyer to take over the home on HouseCue. They get its records: every job, who did it and when, photos, warranties that transfer, rooms and appliances. Not your invoices, prices, messages or personal documents. Until they accept, it’s Sale pending: read-only for you, you can still add documents, and you can cancel the sale. When they accept, it’s theirs and everyone it’s shared with loses access.`}
      fields={[
        { key: 'buyer', label: 'Buyer’s Name', field: { kind: 'text', placeholder: 'First and last name' } },
        { key: 'email', label: 'Buyer’s Email', field: { kind: 'email', placeholder: 'name@example.com' }, validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? undefined : 'Enter an email like name@example.com.') },
        { key: 'closing', label: 'Closing Date', field: { kind: 'date' }, optional: true },
        // Review change: the Health Report goes with the invite unless you say not to
        { key: 'report', label: 'Health Report', field: { kind: 'select', options: [SHARE_REPORT, 'Don’t share it'] }, otherField: false },
      ]}
      values={{ buyer: '', email: '', closing: '', report: SHARE_REPORT }}
      submitLabel="Send Transfer Invite"
      countsAsEdit={false}
      width="wide"
      onSave={(v) => {
        const closing = v.closing ? new Date(`${v.closing}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : undefined;
        setHomeInactive(fresh, target.id, { reason: 'Sold', since: today(), sale: { buyer: v.buyer.trim(), email: v.email.trim(), closing, sent: today(), status: 'pending', healthReport: v.report === SHARE_REPORT } });
        logActivity({ category: 'home', title: 'Started a home transfer', detail: `${v.buyer.trim()} · ${target.address}` });
        onDone();
      }}
      onCancel={onCancel}
    />
  );
}

/** Review change: the buyer accepted the transfer (prototype: the helper menu's Buyer Accepts): it's theirs now */
export function completeSale(fresh: boolean, target: StatusTarget) {
  const info = loadInactiveHomes(fresh)[target.id];
  if (!info?.sale) return;
  setHomeInactive(fresh, target.id, { ...info, sale: { ...info.sale, status: 'transferred', transferredOn: today() } });
  removeAllPeople(fresh, target.id);
  endAllTenants(fresh, target.id);
  logActivity({ category: 'home', title: 'Home transferred to its buyer', detail: `${info.sale.buyer} · ${target.address}` });
}
