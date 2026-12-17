import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { logActivity } from '../../prototype/activityLog';
import { useCurrentHome } from '../../prototype/HomeContext';
import {
  CLEANING_PRICE,
  extraUnitCost,
  getRental,
  isShortTermRental,
  TURNOVER_STEPS,
  type Stay,
  LIMIT_OPTIONS,
  MOVE_OUT_STEPS,
  today,
  updateRental,
  useRentalsChanged,
  type RentalRequest,
  type RentalUnit,
  type RequestUrgency,
} from '../../prototype/rentals';
import { FormDialog } from '../../shells/EditDialog';
import './_rental-tab.css';

/**
 * Review change (not in Figma): the Rental tab of a homeowner's rental property (C95, a property whose type includes
 * Rental Property; prototype/rentals.ts). The landlord app's tenant tools, for one property and the owner's own name:
 * - Units and tenants (as C82 Tenants & access): invite a tenant to a vacant unit, end a tenant's access, add a unit
 * - Tenant requests (as C86 Approval queue): over the property's limit they wait for Approve / Decline; under it the
 *   agent approves them
 * - Approval limit: one per property
 * - Move-out and turnover (as C87): a short checklist per move-out; finishing it leaves the unit vacant
 * Maintenance only (no rent or lease amounts). Review change: that's the Long-Term Rental's tab; a Short-Term Rental's
 * (ShortTermTab) has its stays and the turnover cleaning between them, and the same approval limit. Co-hosts, cleaners
 * and property managers are shared on the People tab.
 */

const URGENCY_TONE: Record<RequestUrgency, StatusTone> = { Urgent: 'danger', Soon: 'warning', Routine: 'info' };
const STATUS_LABEL: Record<RentalRequest['status'], string> = {
  waiting: 'Waiting for you',
  approved: 'Approved by you',
  declined: 'Declined',
  auto: 'Approved by your agent',
};
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const fromIso = (iso: string) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

type Dialog =
  | { kind: 'invite'; unit: RentalUnit }
  | { kind: 'end'; unit: RentalUnit }
  | { kind: 'unit' }
  | { kind: 'limit' }
  | { kind: 'moveOut' }
  | { kind: 'decline'; request: RentalRequest };

export function RentalTab({ fresh }: { fresh: boolean }) {
  const { home } = useCurrentHome();
  useRentalsChanged();
  return isShortTermRental(fresh, home.id) ? <ShortTermTab fresh={fresh} /> : <LongTermTab fresh={fresh} />;
}

function LongTermTab({ fresh }: { fresh: boolean }) {
  const { home } = useCurrentHome();
  useRentalsChanged();
  const rental = getRental(fresh, home.id);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const update = (change: Parameters<typeof updateRental>[2], done: string, activity: string) => {
    updateRental(fresh, home.id, change);
    setNote(done);
    logActivity({ category: 'home', title: activity, detail: home.address });
  };
  const unitName = (id: string) => rental.units.find((u) => u.id === id)?.name ?? '';
  const waiting = rental.requests.filter((r) => r.status === 'waiting');
  const recent = rental.requests.filter((r) => r.status !== 'waiting');
  const occupied = rental.units.filter((u) => u.tenant && !u.tenant.invited);
  const billing = extraUnitCost(rental.units.length);

  const setRequest = (id: string, status: RentalRequest['status']) =>
    update(
      (r) => ({ ...r, requests: r.requests.map((q) => (q.id === id ? { ...q, status } : q)) }),
      status === 'approved' ? 'Request approved: your agent books the pro' : 'Request declined: the tenant is told',
      status === 'approved' ? 'Approved a tenant request' : 'Declined a tenant request',
    );

  const units = (
    <Card padding="large" className="hc-rental__card">
      <div className="hc-rental__head">
        <h2 className="hc-large-bold">Units and tenants</h2>
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setDialog({ kind: 'unit' })}>
          Add Unit
        </Button>
      </div>
      <ul className="hc-rental__list">
        {rental.units.map((u) => (
          <li key={u.id} className="hc-rental__row">
            <span className={`hc-rental__avatar${u.tenant ? '' : ' hc-rental__avatar--vacant'}`} aria-hidden>
              {u.tenant ? initials(u.tenant.name) : <Icon name="house" size={16} />}
            </span>
            <span className="hc-rental__text">
              <span className="hc-medium-semibold">
                {u.name} · {u.tenant ? u.tenant.name : 'Vacant'}
                {u.tenant?.invited && <StatusPill label="Invite sent" tone="info" className="hc-rental__pill" />}
              </span>
              <span className="hc-small hc-muted">
                {u.tenant
                  ? u.tenant.invited
                    ? `Waiting for ${u.tenant.name.split(' ')[0]} to accept · ${u.tenant.email}`
                    : [u.leaseEnd && `Lease to ${u.leaseEnd}`, u.access && `access ${u.access}`].filter(Boolean).join(' · ') || `Since ${u.tenant.since}`
                  : (u.note ?? 'No tenant yet')}
              </span>
            </span>
            {u.tenant ? (
              <Button variant="link" size="small" onClick={() => setDialog({ kind: 'end', unit: u })}>
                {u.tenant.invited ? 'Cancel Invite' : 'End Access'}
              </Button>
            ) : (
              <Button variant="secondary" size="small" onClick={() => setDialog({ kind: 'invite', unit: u })}>
                Invite Tenant
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p className="hc-small hc-muted">
        {billing
          ? `Billed like any home on your plan, plus ${billing}.`
          : 'Billed like any home on your plan. Each unit after the first adds $2 a month.'}
      </p>
    </Card>
  );

  const requests = (
    <Card padding="large" className="hc-rental__card">
      <div className="hc-rental__head">
        <h2 className="hc-large-bold">Tenant requests</h2>
        {waiting.length > 0 && <StatusPill label={`${waiting.length} waiting`} tone="danger" />}
      </div>
      {waiting.length === 0 && <p className="hc-medium hc-muted">Nothing waiting. Tenants report issues from their HouseCue app.</p>}
      {waiting.map((r) => (
        <div key={r.id} className="hc-rental__request">
          <div className="hc-rental__request-title">
            <span className="hc-medium-semibold">{r.title}</span>
            <StatusPill label={r.urgency} tone={URGENCY_TONE[r.urgency]} />
          </div>
          <p className="hc-small hc-muted">
            {r.from} · {unitName(r.unitId)} · reported {r.reported}
          </p>
          <p className="hc-small">
            Quote {money(r.quote)}, over your {money(rental.limit)} limit
          </p>
          <div className="hc-rental__actions">
            <Button variant="secondary" size="small" onClick={() => setDialog({ kind: 'decline', request: r })}>
              Decline
            </Button>
            <Button size="small" onClick={() => setRequest(r.id, 'approved')}>
              Approve
            </Button>
          </div>
        </div>
      ))}
      {recent.length > 0 && (
        <>
          <h3 className="hc-medium-semibold hc-rental__sub">Recent</h3>
          <ul className="hc-rental__list">
            {recent.map((r) => (
              <li key={r.id} className="hc-rental__row hc-rental__row--plain">
                <span className="hc-rental__text">
                  <span className="hc-medium">{r.title}</span>
                  <span className="hc-small hc-muted">
                    {money(r.quote)} · {STATUS_LABEL[r.status]} · {r.reported}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );

  const limit = (
    <Card padding="large" className="hc-rental__card">
      <div className="hc-rental__head">
        <h2 className="hc-large-bold">Approval limit</h2>
        <Button variant="link" size="small" onClick={() => setDialog({ kind: 'limit' })}>
          Edit
        </Button>
      </div>
      <p className="hc-h3">{money(rental.limit)}</p>
      <p className="hc-small hc-muted">
        {rental.limit === 0
          ? 'Your agent asks you about every tenant request for this property.'
          : `Your agent approves tenant requests for this property up to ${money(rental.limit)}. Above that, it asks you.`}
      </p>
    </Card>
  );

  const moveOuts = (
    <Card padding="large" className="hc-rental__card">
      <div className="hc-rental__head">
        <h2 className="hc-large-bold">Move-out and turnover</h2>
        <Button variant="secondary" size="small" onClick={() => setDialog({ kind: 'moveOut' })} disabled={!occupied.length} title={occupied.length ? undefined : 'No tenant to move out'}>
          Start a Move-Out
        </Button>
      </div>
      {rental.moveOuts.length === 0 && (
        <p className="hc-medium hc-muted">When a tenant leaves, plan the walkthrough, cleaning and repairs, and the deposit check here.</p>
      )}
      {rental.moveOuts.map((m) => {
        const done = m.steps.every((s) => s.done);
        return (
          <div key={m.id} className="hc-rental__request">
            <div className="hc-rental__request-title">
              <span className="hc-medium-semibold">
                {unitName(m.unitId)} · {m.tenant}
              </span>
              <span className="hc-small hc-muted">Moves out {m.date}</span>
            </div>
            {m.steps.map((s, i) => (
              <Checkbox
                key={s.label}
                label={s.label}
                checked={s.done}
                onChange={() =>
                  updateRental(fresh, home.id, (r) => ({
                    ...r,
                    moveOuts: r.moveOuts.map((x) => (x.id === m.id ? { ...x, steps: x.steps.map((y, j) => (j === i ? { ...y, done: !y.done } : y)) } : x)),
                  }))
                }
              />
            ))}
            <div className="hc-rental__actions">
              <Button
                size="small"
                disabled={!done}
                title={done ? undefined : 'Tick every step first'}
                onClick={() =>
                  update(
                    (r) => ({
                      ...r,
                      moveOuts: r.moveOuts.filter((x) => x.id !== m.id),
                      units: r.units.map((u) => (u.id === m.unitId ? { id: u.id, name: u.name, note: `Turnover done ${today()}` } : u)),
                    }),
                    `${unitName(m.unitId)} is ready for a new tenant`,
                    'Finished a turnover',
                  )
                }
              >
                Finish Turnover
              </Button>
            </div>
          </div>
        );
      })}
    </Card>
  );

  return (
    <div className="hc-rental">
      {note && (
        <p className="hc-small hc-rental__note" role="status">
          <Icon name="success" size={16} /> {note}
        </p>
      )}
      <div className="hc-rental__cols">
        <div className="hc-rental__col">
          {units}
          {moveOuts}
        </div>
        <div className="hc-rental__col">
          {requests}
          {limit}
        </div>
      </div>

      {dialog?.kind === 'invite' && (
        <FormDialog
          title={`Invite a tenant to ${dialog.unit.name}`}
          description="They get an email to join HouseCue as your tenant: they report issues, set when pros can come in and follow repairs. You see their requests here."
          fields={[
            { key: 'name', label: 'Tenant Name', field: { kind: 'text' } },
            { key: 'email', label: 'Email', field: { kind: 'email' } },
            { key: 'leaseEnd', label: 'Lease Ends', field: { kind: 'date' }, optional: true },
          ]}
          values={{ name: '', email: '', leaseEnd: '' }}
          submitLabel="Send Invite"
          countsAsEdit={false}
          onSave={(v) => {
            const unitId = dialog.unit.id;
            update(
              (r) => ({
                ...r,
                units: r.units.map((u) =>
                  u.id === unitId ? { ...u, note: undefined, tenant: { name: v.name.trim(), email: v.email.trim(), since: today(), invited: true }, leaseEnd: fromIso(v.leaseEnd) || undefined } : u,
                ),
              }),
              `Invite sent to ${v.name.trim()}`,
              'Invited a tenant',
            );
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'end' && dialog.unit.tenant && (
        <FormDialog
          title={dialog.unit.tenant.invited ? `Cancel ${dialog.unit.tenant.name}’s invite?` : `End ${dialog.unit.tenant.name}’s access?`}
          description={
            dialog.unit.tenant.invited
              ? 'The invite link stops working. You can invite someone again anytime.'
              : `They can no longer report issues or see ${dialog.unit.name} in HouseCue. Their past requests stay in your records. To plan the move-out first, use Start a Move-Out.`
          }
          fields={[]}
          values={{}}
          submitLabel={dialog.unit.tenant.invited ? 'Cancel Invite' : 'End Access'}
          cancelLabel="Keep"
          submitVariant="destructive"
          countsAsEdit={false}
          onSave={() => {
            const unit = dialog.unit;
            update(
              (r) => ({
                ...r,
                units: r.units.map((u) => (u.id === unit.id ? { id: u.id, name: u.name, note: unit.tenant?.invited ? undefined : 'Tenant access ended' } : u)),
              }),
              unit.tenant?.invited ? 'Invite cancelled' : `${unit.tenant?.name}’s access ended`,
              unit.tenant?.invited ? 'Cancelled a tenant invite' : 'Ended a tenant’s access',
            );
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'unit' && (
        <FormDialog
          title="Add a unit"
          description={`A separate place to rent on this property, like a casita or the other half of a duplex. ${
            rental.units.length >= 1 ? 'It adds $2 a month to your plan.' : ''
          }`}
          fields={[{ key: 'name', label: 'Unit Name', field: { kind: 'text', placeholder: 'Casita' } }]}
          values={{ name: '' }}
          submitLabel="Add Unit"
          countsAsEdit={false}
          onSave={(v) => {
            update((r) => ({ ...r, units: [...r.units, { id: `unit-${Date.now()}`, name: v.name.trim() }] }), `${v.name.trim()} added`, 'Added a rental unit');
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'limit' && (
        <FormDialog
          title="Approval limit"
          description="For this property only. Your agent approves a tenant request up to this amount and books the pro; above it, it asks you first. Urgent safety issues always reach you right away."
          fields={[{ key: 'limit', label: 'Approve Up To', field: { kind: 'select', options: LIMIT_OPTIONS.map((n) => (n === 0 ? 'Ask me every time' : money(n))) } }]}
          values={{ limit: rental.limit === 0 ? 'Ask me every time' : money(rental.limit) }}
          submitLabel="Save"
          onSave={(v) => {
            const n = v.limit.startsWith('$') ? Number(v.limit.replace(/\D/g, '')) : 0;
            update((r) => ({ ...r, limit: n }), `Approval limit set to ${n ? money(n) : 'ask every time'}`, 'Changed a rental’s approval limit');
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'moveOut' && (
        <FormDialog
          title="Start a move-out"
          description="Plan the turnover: the final walkthrough, cleaning and repairs, then the deposit check. The tenant keeps access until you finish."
          fields={[
            { key: 'unit', label: 'Unit', field: { kind: 'select', options: occupied.map((u) => `${u.name} · ${u.tenant?.name}`) } },
            { key: 'date', label: 'Move-Out Date', field: { kind: 'date' } },
          ]}
          values={{ unit: occupied.length === 1 ? `${occupied[0].name} · ${occupied[0].tenant?.name}` : '', date: '' }}
          submitLabel="Start Move-Out"
          countsAsEdit={false}
          onSave={(v) => {
            const unit = occupied.find((u) => `${u.name} · ${u.tenant?.name}` === v.unit);
            if (!unit?.tenant) return setDialog(null);
            const tenant = unit.tenant.name;
            update(
              (r) => ({
                ...r,
                moveOuts: [...r.moveOuts, { id: `move-${Date.now()}`, unitId: unit.id, tenant, date: fromIso(v.date), steps: MOVE_OUT_STEPS.map((label) => ({ label, done: false })) }],
              }),
              `Move-out started for ${tenant}`,
              'Started a move-out',
            );
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'decline' && (
        <FormDialog
          title="Decline this request?"
          description={`${dialog.request.title}. ${dialog.request.from} is told it was declined, with your note.`}
          fields={[{ key: 'note', label: 'Note to Tenant', field: { kind: 'text', placeholder: 'I’ll have my own plumber look at it' }, optional: true }]}
          values={{ note: '' }}
          submitLabel="Decline"
          countsAsEdit={false}
          onSave={() => {
            setRequest(dialog.request.id, 'declined');
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}

/**
 * Review change: a Short-Term Rental's tab (like Airbnb). Stays (added here; a link to the booking calendar is for
 * later), each with the turnover cleaning after its check-out: Book Cleaning books it (the agent's usual cleaner), Mark
 * Done once it's cleaned. What happens between every stay, and the approval limit for repairs.
 */
function ShortTermTab({ fresh }: { fresh: boolean }) {
  const { home } = useCurrentHome();
  const rental = getRental(fresh, home.id);
  const stays = rental.stays ?? [];
  const [adding, setAdding] = useState(false);
  const [editingLimit, setEditingLimit] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const update = (change: Parameters<typeof updateRental>[2], done: string, activity: string) => {
    updateRental(fresh, home.id, change);
    setNote(done);
    logActivity({ category: 'home', title: activity, detail: home.address });
  };
  const setCleaning = (id: string, cleaning: Stay['cleaning']) =>
    update(
      (r) => ({ ...r, stays: (r.stays ?? []).map((s) => (s.id === id ? { ...s, cleaning } : s)) }),
      cleaning === 'booked' ? 'Cleaning booked for check-out day' : 'Turnover marked done',
      cleaning === 'booked' ? 'Booked a turnover cleaning' : 'Finished a turnover',
    );
  const CLEANING: Record<Stay['cleaning'], { label: string; tone: StatusTone }> = {
    needed: { label: 'Cleaning to book', tone: 'warning' },
    booked: { label: 'Cleaning booked', tone: 'info' },
    done: { label: 'Turnover done', tone: 'success' },
  };

  return (
    <div className="hc-rental">
      {note && (
        <p className="hc-small hc-rental__note" role="status">
          <Icon name="success" size={16} /> {note}
        </p>
      )}
      <div className="hc-rental__cols">
        <div className="hc-rental__col">
          <Card padding="large" className="hc-rental__card">
            <div className="hc-rental__head">
              <h2 className="hc-large-bold">Stays and turnovers</h2>
              <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setAdding(true)}>
                Add a Stay
              </Button>
            </div>
            {stays.length === 0 && <p className="hc-medium hc-muted">No stays yet. Add your bookings to plan the cleaning between them.</p>}
            <ul className="hc-rental__list">
              {stays.map((s) => (
                <li key={s.id} className="hc-rental__row">
                  <span className="hc-rental__avatar hc-rental__avatar--vacant" aria-hidden>
                    <Icon name="calendar" size={16} />
                  </span>
                  <span className="hc-rental__text">
                    <span className="hc-medium-semibold">
                      {s.guest}
                      <StatusPill label={CLEANING[s.cleaning].label} tone={CLEANING[s.cleaning].tone} className="hc-rental__pill" />
                    </span>
                    <span className="hc-small hc-muted">
                      {s.checkIn} – {s.checkOut} · turnover on check-out day
                    </span>
                  </span>
                  {s.cleaning === 'needed' && (
                    <Button size="small" onClick={() => setCleaning(s.id, 'booked')}>
                      Book Cleaning
                    </Button>
                  )}
                  {s.cleaning === 'booked' && (
                    <Button variant="link" size="small" onClick={() => setCleaning(s.id, 'done')}>
                      Mark Done
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <p className="hc-small hc-muted">
              Cleaning is about {money(CLEANING_PRICE)} a turnover. Linking your booking calendar is coming later.
            </p>
          </Card>
        </div>
        <div className="hc-rental__col">
          <Card padding="large" className="hc-rental__card">
            <h2 className="hc-large-bold">Between every stay</h2>
            <ul className="hc-rental__steps">
              {TURNOVER_STEPS.map((t) => (
                <li key={t} className="hc-medium">
                  <Icon name="success" size={16} /> {t}
                </li>
              ))}
            </ul>
            <p className="hc-small hc-muted">Share the property with your co-host on the People tab (as a property manager), so they can follow the turnovers too.</p>
          </Card>
          <Card padding="large" className="hc-rental__card">
            <div className="hc-rental__head">
              <h2 className="hc-large-bold">Approval limit</h2>
              <Button variant="link" size="small" onClick={() => setEditingLimit(true)}>
                Edit
              </Button>
            </div>
            <p className="hc-h3">{rental.limit ? money(rental.limit) : 'Ask every time'}</p>
            <p className="hc-small hc-muted">
              {rental.limit
                ? `Your agent approves repairs and cleanings for this property up to ${money(rental.limit)}. Above that, it asks you.`
                : 'Your agent asks you about every repair and cleaning for this property.'}
            </p>
          </Card>
        </div>
      </div>

      {adding && (
        <FormDialog
          title="Add a stay"
          description="Your agent plans the turnover cleaning for the check-out day."
          fields={[
            { key: 'guest', label: 'Guest Name', field: { kind: 'text', placeholder: 'Okafor family' } },
            { key: 'checkIn', label: 'Check-In', field: { kind: 'date' } },
            { key: 'checkOut', label: 'Check-Out', field: { kind: 'date' } },
          ]}
          values={{ guest: '', checkIn: '', checkOut: '' }}
          submitLabel="Add Stay"
          countsAsEdit={false}
          onSave={(v) => {
            update(
              (r) => ({
                ...r,
                stays: [...(r.stays ?? []), { id: `stay-${Date.now()}`, guest: v.guest.trim(), checkIn: fromIso(v.checkIn), checkOut: fromIso(v.checkOut), cleaning: 'needed' }],
              }),
              `Stay added for ${v.guest.trim()}`,
              'Added a short-term stay',
            );
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}
      {editingLimit && (
        <FormDialog
          title="Approval limit"
          description="For this property only. Your agent approves a repair or cleaning up to this amount and books it; above it, it asks you first. Urgent safety issues always reach you right away."
          fields={[{ key: 'limit', label: 'Approve Up To', field: { kind: 'select', options: LIMIT_OPTIONS.map((n) => (n === 0 ? 'Ask me every time' : money(n))) } }]}
          values={{ limit: rental.limit === 0 ? 'Ask me every time' : money(rental.limit) }}
          submitLabel="Save"
          onSave={(v) => {
            const n = v.limit.startsWith('$') ? Number(v.limit.replace(/\D/g, '')) : 0;
            update((r) => ({ ...r, limit: n }), `Approval limit set to ${n ? money(n) : 'ask every time'}`, 'Changed a rental’s approval limit');
            setEditingLimit(false);
          }}
          onCancel={() => setEditingLimit(false)}
        />
      )}
    </div>
  );
}
