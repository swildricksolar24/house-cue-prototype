import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  LANG_NAME,
  PRIORITY_TONE,
  QUEUES,
  STAFF_STATUS,
  roleById,
  rulesOf,
  saveAssignment,
  useStaff,
  useStaffState,
  type Lang,
  type Queue,
  type Staff,
  type StaffMetro,
} from './_staff-data';
import './AD31-queue-metro-and-language-assignment.css';

type Draft = { queues: Queue[]; metros: StaffMetro[]; langs: Lang[] };
const METROS: StaffMetro[] = ['Phoenix', 'Tucson'];
const LANGS: Lang[] = ['EN', 'ES'];
/** Figma's frame: Staff 1, the senior agent */
const DEFAULT_STAFF = 'ray-molina';

const toggle = <T,>(xs: T[], x: T, order: readonly T[]) => (xs.includes(x) ? xs.filter((y) => y !== x) : order.filter((y) => xs.includes(y) || y === x));
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * AD31 Queue, metro and language assignment — Figma web 215:5089 "Queue, metro and language assignment (panel on
 * AD03)" (J4 Admin, AW2). Nav: Platform, as Figma highlights. Opened from Staff roles and permissions (?from=roles,
 * with ?staff=<id>; without one it shows Ray Molina, Figma's "Staff 1 · senior agent"), so the breadcrumb reads Staff
 * roles and permissions / Queue, metro and language assignment as drawn.
 * Review change (redesign for the ~726px content column): Figma's two columns (a 360px Staff member card | the
 * Assignment card) are stacked: Staff member, then Assignment.
 * Review change: the Staff member card starts with a "Staff member" select to switch person (updates ?staff=), and
 * adds Status, Metros and Languages lines (Figma: Role, Refund limit, Two-factor).
 * Review change: the queue chips are every queue the routing rules and staff use: General, Refunds, Disputes,
 * Emergencies, Recovery (Figma's five), plus Money, Fraud and Abuse (finance and trust and safety, from AD03's
 * table). The chips start at the person's saved assignment: for Ray Molina that's Refunds and Disputes, All metros,
 * English and Spanish, as AD03's row says (Figma's chips show Refunds, All and English only).
 * Review change: Metros "All" picks both metros; picking one metro on its own clears All. At least one metro and one
 * language must stay picked. Save assignment needs a change; it updates Staff roles and permissions, shows a success
 * banner and is logged to the System audit log (filter Roles).
 * Review change: under the chips, "Gets these tickets" lists the routing rules whose queue this person is in (from
 * Routing rules and SLA targets, linked with ?from=assignment, the breadcrumb Figma draws on AD32), so the effect of
 * the assignment is visible.
 * Review change: a deactivated person's chips are disabled with a note to reactivate them in User management.
 */
export default function QueueMetroAndLanguageAssignment(_: ScreenProps) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const staff = useStaff();
  const state = useStaffState();
  const person = staff.find((p) => p.id === params.get('staff')) ?? staff.find((p) => p.id === DEFAULT_STAFF)!;

  const fromPerson = (p: Staff): Draft => ({ queues: p.queues, metros: p.metros, langs: p.langs });
  const [draft, setDraft] = useState<Draft>(() => fromPerson(person));
  const [note, setNote] = useState<string | null>(null);

  // Switching person (the select, or a new ?staff=) starts from their saved assignment
  useEffect(() => {
    setDraft(fromPerson(person));
    setNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person.id]);

  const role = roleById(person.role);
  const off = person.status === 'deactivated';
  const all = draft.metros.length === METROS.length;
  const changed = !same(draft.queues, person.queues) || !same(draft.metros, person.metros) || !same(draft.langs, person.langs);
  const valid = draft.metros.length > 0 && draft.langs.length > 0;
  const gets = rulesOf(state).filter((r) => draft.queues.includes(r.queue));

  const switchTo = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('staff', id);
    navigate({ search: `?${next.toString()}` }, { replace: true });
  };

  const save = () => {
    saveAssignment(person, draft);
    setNote(`${person.name}’s assignment is saved. Routing now sends them ${gets.length ? gets.map((r) => r.type).join(', ') : 'no'} tickets.`);
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Queue, metro and language assignment')}
      title={`${person.name} · ${role.label.toLowerCase()}`}
      subtitle="Assignment panel on Staff roles and permissions"
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=assignment')}>View in the System audit log</Link>
        </Banner>
      )}

      <Card gap={3}>
        <h2 className="hc-large-bold">Staff member</h2>
        <Select
          label="Staff member"
          hideLabel
          options={staff.map((p) => ({ value: p.id, label: `${p.name}${p.you ? ' (you)' : ''} · ${roleById(p.role).label}` }))}
          value={person.id}
          onValueChange={switchTo}
        />
        <dl className="hc-support-kv">
          <div>
            <dt>Role</dt>
            <dd>{role.label}</dd>
          </div>
          <div>
            <dt>Refund limit</dt>
            <dd>{person.limit}</dd>
          </div>
          <div>
            <dt>Two-factor</dt>
            <dd>{person.twoFactor}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <StatusPill label={STAFF_STATUS[person.status].label} tone={STAFF_STATUS[person.status].tone} />
            </dd>
          </div>
        </dl>
        <div className="hc-support-actions">
          <Button variant="secondary" size="small" to={adminPath('AD03', `?staff=${person.id}&from=assignment`)}>
            Change role
          </Button>
        </div>
      </Card>

      <Card gap={3}>
        <h2 className="hc-large-bold">Assignment</h2>
        {off && (
          <Banner tone="info">
            {person.name} is deactivated. Reactivate the account in{' '}
            <Link to={adminPath('AD02', '?from=assignment')}>User management</Link> to assign queues.
          </Banner>
        )}
        <div className="hc-ad31-group">
          <h3 className="hc-medium-semibold" id="hc-ad31-queues">
            Queues
          </h3>
          <ChipGroup role="group" aria-labelledby="hc-ad31-queues">
            {QUEUES.map((q) => (
              <Chip key={q} disabled={off} selected={draft.queues.includes(q)} onClick={() => setDraft({ ...draft, queues: toggle(draft.queues, q, QUEUES) })}>
                {q}
              </Chip>
            ))}
          </ChipGroup>
        </div>
        <div className="hc-ad31-group">
          <h3 className="hc-medium-semibold" id="hc-ad31-metros">
            Metros
          </h3>
          <ChipGroup role="group" aria-labelledby="hc-ad31-metros">
            {METROS.map((m) => (
              <Chip
                key={m}
                disabled={off}
                selected={!all && draft.metros.includes(m)}
                onClick={() => setDraft({ ...draft, metros: all ? [m] : toggle(draft.metros, m, METROS) })}
              >
                {m}
              </Chip>
            ))}
            <Chip disabled={off} selected={all} onClick={() => setDraft({ ...draft, metros: all ? [] : [...METROS] })}>
              All
            </Chip>
          </ChipGroup>
        </div>
        <div className="hc-ad31-group">
          <h3 className="hc-medium-semibold" id="hc-ad31-langs">
            Languages
          </h3>
          <ChipGroup role="group" aria-labelledby="hc-ad31-langs">
            {LANGS.map((l) => (
              <Chip key={l} disabled={off} selected={draft.langs.includes(l)} onClick={() => setDraft({ ...draft, langs: toggle(draft.langs, l, LANGS) })}>
                {LANG_NAME[l]}
              </Chip>
            ))}
          </ChipGroup>
        </div>
        <p className="hc-small hc-muted">Routing sends tickets only to staff who match the queue, metro and language.</p>

        <div className="hc-ad31-gets">
          <h3 className="hc-medium-semibold">Gets these tickets</h3>
          {gets.length ? (
            <ul className="hc-ad31-rules">
              {gets.map((r) => (
                <li key={r.id}>
                  <StatusPill label={r.priority} tone={PRIORITY_TONE[r.priority]} />
                  <span className="hc-medium">{r.type}</span>
                  <span className="hc-small hc-muted">
                    {r.queue} queue · first reply {r.chat} chat{r.email !== '—' ? `, ${r.email} email` : ''}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hc-small hc-muted">No queue picked: routing sends this person no tickets.</p>
          )}
          <p className="hc-small hc-muted">
            Which ticket types go to which queue is set on{' '}
            <Link className="hc-ad31-link" to={adminPath('AD32', '?from=assignment')}>
              Routing rules and SLA targets
            </Link>
            .
          </p>
        </div>

        {!valid && !off && <p className="hc-small hc-ad31-error">Pick at least one metro and one language.</p>}
        <div className="hc-support-actions">
          <Button disabled={off || !changed || !valid} onClick={save}>
            Save assignment
          </Button>
          {changed && !off && (
            <Button variant="secondary" onClick={() => setDraft(fromPerson(person))}>
              Undo changes
            </Button>
          )}
        </div>
      </Card>
    </AdminPage>
  );
}
