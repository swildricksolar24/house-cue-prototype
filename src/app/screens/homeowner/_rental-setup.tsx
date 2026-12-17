import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Select } from '../../../components/Select/Select';
import { logActivity } from '../../prototype/activityLog';
import { useCurrentHome } from '../../prototype/HomeContext';
import {
  extraUnitCost,
  getRental,
  isLongTermRental,
  isRental,
  isShortTermRental,
  LIMIT_OPTIONS,
  today,
  updateRental,
  useRentalsChanged,
  type RentalUnit,
} from '../../prototype/rentals';
import { FormDialog } from '../../shells/EditDialog';
import { fromIso } from './_rental-projects';
import './_rental-projects.css';

/**
 * Review change (not in Figma): the parts of a rental that aren't projects, each where the same kind of thing lives for
 * any property (prototype/rentals.ts):
 * - RentalUnits: a long-term rental's units, a card on Details (Add Unit; Remove on an empty unit after the first;
 *   billing note)
 * - TenantInviteDialog: invite a tenant to a vacant unit, from People
 * - ApprovalLimitCard: the approval limit, a card in Settings (either kind of rental)
 */
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export function RentalUnits({ fresh, disabled }: { fresh: boolean; disabled?: boolean }) {
  const { home } = useCurrentHome();
  useRentalsChanged();
  const [adding, setAdding] = useState(false);
  if (!isLongTermRental(fresh, home.id)) return null;
  const rental = getRental(fresh, home.id);
  const billing = extraUnitCost(rental.units.length);
  const log = (title: string) => logActivity({ category: 'home', title, detail: home.address });
  return (
    <Card padding="large" gap={3} className="hc-c95-group">
      <h3 className="hc-large-bold">Units</h3>
      <div className="hc-c95-grid">
        <ul className="hc-rental-units">
          {rental.units.map((u, i) => (
            <li key={u.id}>
              <span className="hc-rental-units__text">
                <span className="hc-medium-semibold">{u.name}</span>
                <span className="hc-small hc-muted">
                  {u.tenant ? `${u.tenant.name}${u.tenant.invited ? ' · invite sent' : ''}` : (u.note ?? 'Vacant')}
                </span>
              </span>
              {!u.tenant && i > 0 && (
                <Button
                  variant="link"
                  size="small"
                  disabled={disabled}
                  onClick={() => {
                    updateRental(fresh, home.id, (r) => ({ ...r, units: r.units.filter((x) => x.id !== u.id) }));
                    log('Removed a rental unit');
                  }}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        <div className="hc-rental-units__foot">
          <p className="hc-small hc-muted">
            {billing ? `Billed like any home on your plan, plus ${billing}.` : 'Each unit after the first adds $2 a month.'} Tenants are invited to a unit on People.
          </p>
          <Button variant="secondary" size="small" leadingIcon="plus" disabled={disabled} onClick={() => setAdding(true)}>
            Add Unit
          </Button>
        </div>
      </div>
      {adding && (
        <FormDialog
          title="Add a unit"
          description="A separate place to rent on this property, like a casita or the other half of a duplex. It adds $2 a month to your plan."
          fields={[{ key: 'name', label: 'Unit Name', field: { kind: 'text', placeholder: 'Casita' } }]}
          values={{ name: '' }}
          submitLabel="Add Unit"
          countsAsEdit={false}
          onSave={(v) => {
            updateRental(fresh, home.id, (r) => ({ ...r, units: [...r.units, { id: `unit-${Date.now()}`, name: v.name.trim() }] }));
            log('Added a rental unit');
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}
    </Card>
  );
}

/** The vacant units of a long-term rental (People offers Invite Tenant when there's one) */
export const vacantUnits = (fresh: boolean, homeId: string): RentalUnit[] =>
  isLongTermRental(fresh, homeId) ? getRental(fresh, homeId).units.filter((u) => !u.tenant) : [];

export function TenantInviteDialog({ fresh, unitId, onDone, onCancel }: { fresh: boolean; unitId?: string; onDone: (name: string) => void; onCancel: () => void }) {
  const { home } = useCurrentHome();
  const vacant = vacantUnits(fresh, home.id);
  const start = vacant.find((u) => u.id === unitId) ?? (vacant.length === 1 ? vacant[0] : undefined);
  return (
    <FormDialog
      title="Invite a tenant"
      description="They get an email to join HouseCue as your tenant: they report issues, set when pros can come in and follow repairs. Their requests show on Projects."
      fields={[
        { key: 'unit', label: 'Unit', field: { kind: 'select', options: vacant.map((u) => u.name) }, otherField: false },
        { key: 'name', label: 'Tenant Name', field: { kind: 'text' } },
        { key: 'email', label: 'Email', field: { kind: 'email' } },
        { key: 'leaseEnd', label: 'Lease Ends', field: { kind: 'date' }, optional: true },
      ]}
      values={{ unit: start?.name ?? '', name: '', email: '', leaseEnd: '' }}
      submitLabel="Send Invite"
      countsAsEdit={false}
      onSave={(v) => {
        const unit = vacant.find((u) => u.name === v.unit);
        if (!unit) return onCancel();
        updateRental(fresh, home.id, (r) => ({
          ...r,
          units: r.units.map((u) =>
            u.id === unit.id ? { ...u, note: undefined, tenant: { name: v.name.trim(), email: v.email.trim(), since: today(), invited: true }, leaseEnd: fromIso(v.leaseEnd) || undefined } : u,
          ),
        }));
        logActivity({ category: 'home', title: 'Invited a tenant', detail: home.address });
        onDone(v.name.trim());
      }}
      onCancel={onCancel}
    />
  );
}

export function ApprovalLimitCard({ fresh }: { fresh: boolean }) {
  const { home } = useCurrentHome();
  useRentalsChanged();
  if (!isRental(fresh, home.id)) return null;
  const limit = getRental(fresh, home.id).limit;
  const what = isShortTermRental(fresh, home.id) ? 'repairs and cleanings' : 'tenant requests';
  return (
    <Card padding="large" gap={3}>
      <h3 className="hc-large-bold">Rental</h3>
      <Select
        label="Approval limit"
        helper={
          limit
            ? `Your agent approves ${what} for this property up to ${money(limit)} and books the pro. Above that, it asks you. Urgent safety issues always reach you right away.`
            : `Your agent asks you about every one of this property’s ${what}.`
        }
        placeholder=""
        options={LIMIT_OPTIONS.map((n) => ({ value: String(n), label: n ? `Up to ${money(n)}` : 'Ask me every time' }))}
        value={String(limit)}
        onValueChange={(v) => {
          updateRental(fresh, home.id, (r) => ({ ...r, limit: Number(v) }));
          logActivity({ category: 'agent', title: 'Changed a rental’s approval limit', detail: home.address });
        }}
      />
    </Card>
  );
}
