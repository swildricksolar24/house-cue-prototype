import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { logActivity } from '../../prototype/activityLog';
import { useCurrentHome } from '../../prototype/HomeContext';
import { screenPath } from '../../prototype/journeys';
import {
  CLEANING_PRICE,
  getRental,
  isLongTermRental,
  isShortTermRental,
  MOVE_OUT_STEPS,
  today,
  TURNOVER_STEPS,
  updateRental,
  useRentalsChanged,
  useRentalsWaiting,
  type RentalRequest,
  type RequestUrgency,
  type Turnover,
} from '../../prototype/rentals';
import { openConvoDock } from '../../messages/dockStore';
import { ensureConvo, OWNER, PARTIES, registerParty, sendMessage } from '../../messages/store';
import { FormDialog } from '../../shells/EditDialog';
import './_rental-projects.css';

/**
 * Review change (not in Figma): a rental's work, as projects on its Projects tab (C95 ?tab=jobs; prototype/rentals.ts),
 * above the property's other projects. There's no Rental tab: the units are on Details, tenants on People and the
 * approval limit in Settings.
 * - Long-Term Rental: tenant requests (over the approval limit they wait for Approve / Decline; under it the agent
 *   approved them) and move-out turnovers (Start a Move-Out: walkthrough, cleaning and repairs, deposit check; Finish
 *   Turnover leaves the unit vacant)
 * - Short-Term Rental: a turnover cleaning for each check-out (Book Cleaning, then Mark Done; Add a Cleaning)
 */
const URGENCY_TONE: Record<RequestUrgency, StatusTone> = { Urgent: 'danger', Soon: 'warning', Routine: 'info' };
const REQUEST_STATUS: Record<RentalRequest['status'], { label: string; tone: StatusTone }> = {
  waiting: { label: 'Waiting for you', tone: 'danger' },
  approved: { label: 'Approved by you', tone: 'success' },
  declined: { label: 'Declined', tone: 'neutral' },
  auto: { label: 'Approved by your agent', tone: 'success' },
};
const CLEANING: Record<Turnover['status'], { label: string; tone: StatusTone }> = {
  needed: { label: 'To book', tone: 'warning' },
  booked: { label: 'Booked', tone: 'info' },
  done: { label: 'Done', tone: 'success' },
};
/** A tenant's id in Messages, by name; one not met yet is added for the visit */
function tenantId(name: string): string {
  const known = Object.entries(PARTIES).find(([, p]) => p.name === name);
  if (known) return known[0];
  const id = `renter-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  registerParty(id, { name, role: 'tenant', sub: 'Tenant' });
  return id;
}
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
export const fromIso = (iso: string) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

export function RentalProjects({ fresh }: { fresh: boolean }) {
  const { home } = useCurrentHome();
  useRentalsChanged();
  const rental = getRental(fresh, home.id);
  const long = isLongTermRental(fresh, home.id);
  const short = isShortTermRental(fresh, home.id);
  const [declining, setDeclining] = useState<RentalRequest | null>(null);
  const [movingOut, setMovingOut] = useState(false);
  const [addingCleaning, setAddingCleaning] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!long && !short) return null;

  const update = (change: Parameters<typeof updateRental>[2], done: string, activity: string) => {
    updateRental(fresh, home.id, change);
    setNote(done);
    logActivity({ category: 'home', title: activity, detail: home.address });
  };
  const unitName = (id: string) => rental.units.find((u) => u.id === id)?.name ?? '';
  const occupied = rental.units.filter((u) => u.tenant && !u.tenant.invited);
  const setRequest = (id: string, status: RentalRequest['status']) =>
    update(
      (r) => ({ ...r, requests: r.requests.map((q) => (q.id === id ? { ...q, status } : q)) }),
      status === 'approved' ? 'Request approved: your agent books the pro' : 'Request declined: the tenant is told',
      status === 'approved' ? 'Approved a tenant request' : 'Declined a tenant request',
    );
  const setCleaning = (id: string, status: Turnover['status']) =>
    update(
      (r) => ({ ...r, turnovers: (r.turnovers ?? []).map((t) => (t.id === id ? { ...t, status } : t)) }),
      status === 'booked' ? 'Cleaning booked for the check-out day' : 'Turnover marked done',
      status === 'booked' ? 'Booked a turnover cleaning' : 'Finished a turnover',
    );
  // Waiting first, then the rest in their order
  const askTenant = (q: RentalRequest) => ensureConvo({ kind: 'rental', people: [OWNER, tenantId(q.from)], title: q.title, property: home.id, job: { kind: 'job', id: `rental-${q.id}`, label: q.title } });
  const requests = [...rental.requests].sort((a, b) => Number(b.status === 'waiting') - Number(a.status === 'waiting'));
  const turnovers = rental.turnovers ?? [];

  const head = (
    <div className="hc-rental__head">
      <h2 className="hc-large-bold">{long ? 'Tenant requests and move-outs' : 'Turnover cleanings'}</h2>
      {long ? (
        <Button
          variant="secondary"
          size="small"
          onClick={() => setMovingOut(true)}
          disabled={!occupied.length}
          title={occupied.length ? undefined : 'No tenant to move out'}
        >
          Start a Move-Out
        </Button>
      ) : (
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setAddingCleaning(true)}>
          Add a Cleaning
        </Button>
      )}
    </div>
  );

  const longRows = (
    <>
      {requests.length + rental.moveOuts.length === 0 && (
        <p className="hc-medium hc-muted">Nothing yet. Tenants report issues from their HouseCue app, and they show here as projects.</p>
      )}
      {rental.moveOuts.map((m) => {
        const done = m.steps.every((s) => s.done);
        return (
          <div key={m.id} className="hc-rental__item">
            <div className="hc-rental__item-title">
              <span className="hc-medium-semibold">Move-out turnover · {unitName(m.unitId)}</span>
              <StatusPill label="In progress" tone="info" />
            </div>
            <p className="hc-small hc-muted">
              {m.tenant} moves out {m.date}
            </p>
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
      {requests.map((q) => {
        const waiting = q.status === 'waiting';
        return (
          <div key={q.id} className={`hc-rental__item${waiting ? '' : ' hc-rental__item--done'}`}>
            <div className="hc-rental__item-title">
              <span className="hc-medium-semibold">{q.title}</span>
              <span className="hc-rental__pills">
                {waiting && <StatusPill label={q.urgency} tone={URGENCY_TONE[q.urgency]} />}
                <StatusPill label={REQUEST_STATUS[q.status].label} tone={REQUEST_STATUS[q.status].tone} />
              </span>
            </div>
            <p className="hc-small hc-muted">
              Tenant request · {q.from} · {unitName(q.unitId)} · reported {q.reported}
            </p>
            <p className="hc-small">
              Quote {money(q.quote)}
              {waiting ? `, over your ${money(rental.limit)} approval limit` : ''}
            </p>
            <div className="hc-rental__actions">
              {/* Review change: this request's conversation with the tenant (Messages), docked on the page */}
              <Button
                variant="tertiary"
                size="small"
                leadingIcon="chat"
                onClick={() => {
                  const { chatId, convoId } = askTenant(q);
                  openConvoDock(chatId, convoId);
                }}
              >
                Message {q.from.split(' ')[0]}
              </Button>
              {waiting && (
                <>
                <Button variant="secondary" size="small" onClick={() => setDeclining(q)}>
                  Decline
                </Button>
                <Button size="small" onClick={() => setRequest(q.id, 'approved')}>
                  Approve
                </Button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </>
  );

  const shortRows = (
    <>
      {turnovers.length === 0 && <p className="hc-medium hc-muted">No cleanings yet. Add one for each guest’s check-out day.</p>}
      {turnovers.map((t) => (
        <div key={t.id} className={`hc-rental__item${t.status === 'done' ? ' hc-rental__item--done' : ''}`}>
          <div className="hc-rental__item-title">
            <span className="hc-medium-semibold">Turnover cleaning · {t.date}</span>
            <StatusPill label={CLEANING[t.status].label} tone={CLEANING[t.status].tone} />
          </div>
          <p className="hc-small hc-muted">
            {t.after ? `After the ${t.after} check-out · ` : ''}
            {TURNOVER_STEPS.join(', ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}
          </p>
          {t.status !== 'done' && (
            <div className="hc-rental__actions">
              {t.status === 'needed' ? (
                <Button size="small" onClick={() => setCleaning(t.id, 'booked')}>
                  Book Cleaning
                </Button>
              ) : (
                <Button variant="secondary" size="small" onClick={() => setCleaning(t.id, 'done')}>
                  Mark Done
                </Button>
              )}
            </div>
          )}
        </div>
      ))}
      <p className="hc-small hc-muted">Cleaning is about {money(CLEANING_PRICE)} a turnover. Linking your booking calendar is coming later.</p>
    </>
  );

  return (
    <Card padding="large" gap={2} className="hc-rental">
      {head}
      {note && (
        <p className="hc-small hc-rental__note" role="status">
          <Icon name="success" size={16} /> {note}
        </p>
      )}
      {long ? longRows : shortRows}

      {declining && (
        <FormDialog
          title="Decline this request?"
          description={`${declining.title}. ${declining.from} is told it was declined, with your note.`}
          fields={[{ key: 'note', label: 'Note to Tenant', field: { kind: 'text', placeholder: 'I’ll have my own plumber look at it' }, optional: true }]}
          values={{ note: '' }}
          submitLabel="Decline"
          countsAsEdit={false}
          onSave={(v) => {
            setRequest(declining.id, 'declined');
            const { chatId, convoId } = askTenant(declining);
            sendMessage(chatId, convoId, OWNER, `I’m not able to approve “${declining.title}”.${v.note.trim() ? ` ${v.note.trim()}` : ''}`);
            setDeclining(null);
          }}
          onCancel={() => setDeclining(null)}
        />
      )}
      {movingOut && (
        <FormDialog
          title="Start a move-out"
          description="A project for the turnover: the final walkthrough, cleaning and repairs, then the deposit check. The tenant keeps access until you finish."
          fields={[
            { key: 'unit', label: 'Unit', field: { kind: 'select', options: occupied.map((u) => `${u.name} · ${u.tenant?.name}`) } },
            { key: 'date', label: 'Move-Out Date', field: { kind: 'date' } },
          ]}
          values={{ unit: occupied.length === 1 ? `${occupied[0].name} · ${occupied[0].tenant?.name}` : '', date: '' }}
          submitLabel="Start Move-Out"
          countsAsEdit={false}
          onSave={(v) => {
            const unit = occupied.find((u) => `${u.name} · ${u.tenant?.name}` === v.unit);
            if (!unit?.tenant) return setMovingOut(false);
            const tenant = unit.tenant.name;
            update(
              (r) => ({
                ...r,
                moveOuts: [...r.moveOuts, { id: `move-${Date.now()}`, unitId: unit.id, tenant, date: fromIso(v.date), steps: MOVE_OUT_STEPS.map((label) => ({ label, done: false })) }],
              }),
              `Move-out started for ${tenant}`,
              'Started a move-out',
            );
            setMovingOut(false);
          }}
          onCancel={() => setMovingOut(false)}
        />
      )}
      {addingCleaning && (
        <FormDialog
          title="Add a cleaning"
          description="A turnover cleaning on a guest’s check-out day. Your agent books it with your usual cleaner when you say so."
          fields={[
            { key: 'date', label: 'Check-Out Day', field: { kind: 'date' } },
            { key: 'after', label: 'Guest', field: { kind: 'text', placeholder: 'Okafor family' }, optional: true },
          ]}
          values={{ date: '', after: '' }}
          submitLabel="Add Cleaning"
          countsAsEdit={false}
          onSave={(v) => {
            update(
              (r) => ({ ...r, turnovers: [...(r.turnovers ?? []), { id: `clean-${Date.now()}`, date: fromIso(v.date), after: v.after.trim() || undefined, status: 'needed' }] }),
              `Cleaning added for ${fromIso(v.date)}`,
              'Added a turnover cleaning',
            );
            setAddingCleaning(false);
          }}
          onCancel={() => setAddingCleaning(false)}
        />
      )}
    </Card>
  );
}

/**
 * Review change: the Dashboard's note when a rental has projects waiting for you (tenant requests over the limit,
 * cleanings to book); Open goes to that property's Projects tab. Nothing shows when nothing waits.
 */
export function RentalsWaitingNote() {
  const waiting = useRentalsWaiting();
  const { setHomeId } = useCurrentHome();
  const navigate = useNavigate();
  if (!waiting.length) return null;
  const count = waiting.reduce((n, w) => n + w.items.length, 0);
  const first = waiting[0];
  return (
    <Banner tone="warning" title={`${count} rental ${count === 1 ? 'project needs' : 'projects need'} you`}>
      {waiting.map((w) => `${w.address.split(',')[0]}: ${w.items.map((i) => i.title).join(', ')}`).join(' · ')}{' '}
      <Button
        variant="link"
        size="small"
        onClick={() => {
          setHomeId(first.homeId);
          navigate(`${screenPath('C95', 'homeowner')}?tab=jobs`);
        }}
      >
        Open Projects
      </Button>
    </Banner>
  );
}
