import { Fragment, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { CONFIRMED, setAccountStatus, STATUS_PILL, usePeople, type Fact, type PersonNow, type PersonType } from './_people-data';
import './AD02-user-management.css';

const FILTERS = ['All', 'Homeowners', 'Landlords, tenants', 'Vendors', 'Staff', 'Proposals'] as const;
type Filter = (typeof FILTERS)[number];

const isOpenProposal = (p: PersonNow) => p.status.startsWith('proposed-');
function matches(p: PersonNow, f: Filter) {
  if (f === 'All') return true;
  if (f === 'Homeowners') return p.type === 'Homeowner';
  if (f === 'Landlords, tenants') return p.type === 'Landlord' || p.type === 'Tenant';
  if (f === 'Vendors') return p.type === 'Vendor';
  if (f === 'Staff') return p.type === 'Staff';
  return !!p.proposal;
}

const PREFIX: Record<PersonType, string> = { Homeowner: 'H', Landlord: 'L', Tenant: 'T', Vendor: 'V', Staff: 'S' };

/** A destructive action waiting for the admin to confirm it */
type Pending = { id: string; kind: 'confirm' | 'suspend' | 'deactivate' };

/**
 * AD02 User management — Figma web 215:1879 (J4 Admin, the nav's People). Every account on the platform: homeowners,
 * landlords, tenants, pros and staff (_people-data.ts, the same people as the support console and the other admin
 * pages). Search, filters, and the account actions: confirm, change or reject a trust and safety proposal, reinstate,
 * deactivate; View as user opens AD27 (?user=<id>&from=users).
 * Review change (redesign for the ~726px content column): Figma draws the table with the selected account's proposal in
 * a 440px card beside it. Here an account opens under its own row: its details in three columns (email, phone, ID,
 * home or area, plan, joined), then the proposal from trust and safety (Figma's card, same lines and buttons) when there
 * is one, then the account's buttons. Vendor · Phoenix opens as Figma selects it.
 * Review change: Figma's Account cells are placeholders ("Vendor · Phoenix", "Homeowner · Tucson"); the rows name the
 * person (invented names, the support console's people where they overlap: Saguaro Handyman Co. is Figma's Vendor ·
 * Phoenix, Emmett Brown its Homeowner · Tucson, Rillito Roofing its Vendor · Tucson). The Type column moves to a muted
 * line under the name ("Vendor · Phoenix · Handyman"), so the table has Account, Status and Open items.
 * Review change: Figma draws three rows; everyone the console knows is listed (24 accounts) so search and the filters
 * have something to find. Figma's chips are All, Homeowners, Vendors, Staff and Proposals · 2; every chip but All counts
 * the accounts the search found, and a "Landlords, tenants" chip is added (they are users too, and Figma has no chip
 * for them; the short label keeps the six chips on one line). Proposals counts the open proposals; its list keeps
 * decided ones with their new status.
 * Review change (actions, Figma draws the buttons only):
 * - Confirm on a removal or suspension proposal, Change to suspension and Deactivate ask to confirm first (destructive),
 *   then change the status pill and say so in a banner. Confirm on a written warning sends it (Active · warned). Reject
 *   keeps the account active and sends the proposal back to trust and safety.
 * - Reinstate turns a suspended or deactivated account back on (Figma's subtitle: suspend, reinstate or deactivate).
 *   There is no Suspend button: Figma's note says admins never suspend without a proposal.
 * - A change made this visit has Undo. Saguaro Handyman Co.'s proposal is the same case as AD26 Fraud queue's Vendor ·
 *   Phoenix: confirming or rejecting it on either page shows on both; if support sent a proposal from SS21, its action
 *   and reason replace Figma's.
 * - Pros still in verification open AD05 (Open verification); Lorraine Baines's deletion opens AD15 Privacy requests.
 * Review change: the table area alone shows ?state=empty (nothing found), loading and error.
 */
export default function UserManagement(_: ScreenProps) {
  const { screenState, setScreenState } = usePrototype();
  const all = usePeople();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [open, setOpen] = useState<string | null>('saguaro-handyman');
  const [pending, setPending] = useState<Pending | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const people = screenState === 'empty' ? [] : all;
  const q = query.trim().toLowerCase();
  const found = people.filter((p, i) => !q || haystack(p, i).includes(q));
  const shown = found.filter((p) => matches(p, filter));
  const count = (f: Filter) => (f === 'Proposals' ? found.filter(isOpenProposal).length : found.filter((p) => matches(p, f)).length);

  const act = (p: PersonNow, message: string, status: Parameters<typeof setAccountStatus>[1], fraud?: 'confirmed' | 'declined' | 'suspended' | null) => {
    setAccountStatus(p.id, status, fraud);
    setPending(null);
    setNote(message.replace(/\.\./g, '.'));
  };
  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    setPending(null);
  };

  const proposalPanel = (p: PersonNow) => {
    const prop = p.proposal!;
    const verb = prop.kind === 'removal' ? 'Remove' : prop.kind === 'suspension' ? 'Suspend' : 'Warn';
    return (
      <div className="hc-ad02-panel">
        <h3 className="hc-medium-semibold">Proposal from trust and safety</h3>
        <dl className="hc-support-kv">
          {prop.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {pending?.id === p.id && (pending.kind === 'confirm' || pending.kind === 'suspend') ? (
          confirmBox(
            pending.kind === 'suspend' || prop.kind === 'suspension' ? `Suspend ${p.name} for 30 days?` : `Remove ${p.name}?`,
            pending.kind === 'suspend' || prop.kind === 'suspension'
              ? 'They can’t get new jobs or sign in for 30 days, then the account turns back on. Booked jobs are reassigned by the agent; held funds are paid out unless disputed.'
              : 'They’re signed out and taken off the network. Booked jobs are reassigned by the agent; held funds are paid out unless disputed, and the conversion fee is charged.',
            pending.kind === 'suspend' || prop.kind === 'suspension' ? 'Suspend' : 'Remove',
            () =>
              pending.kind === 'suspend'
                ? act(p, `Changed to a 30-day suspension: ${p.name} is suspended and told why. Their booked jobs are reassigned.`, 'suspended', 'suspended')
                : act(p, `Confirmed: ${p.name} is ${prop.kind === 'suspension' ? 'suspended' : 'removed'} and told why. Their booked jobs are reassigned.`, CONFIRMED[prop.kind], 'confirmed'),
          )
        ) : (
          <div className="hc-support-actions">
            <Button
              size="small"
              onClick={() =>
                prop.kind === 'warning'
                  ? act(p, `Written warning sent to ${p.name}. The proposal is closed.`, 'warned', 'confirmed')
                  : setPending({ id: p.id, kind: 'confirm' })
              }
            >
              Confirm
            </Button>
            {prop.kind === 'removal' && (
              <Button size="small" variant="secondary" onClick={() => setPending({ id: p.id, kind: 'suspend' })}>
                Change to suspension
              </Button>
            )}
            <Button
              size="small"
              variant="secondary"
              onClick={() => act(p, `Rejected the proposal to ${verb.toLowerCase()} ${p.name}. It goes back to trust and safety; the account stays active.`, 'active', 'declined')}
            >
              Reject
            </Button>
          </div>
        )}
      </div>
    );
  };

  const confirmBox = (title: string, body: string, label: string, onConfirm: () => void) => (
    <div className="hc-ad02-confirm" role="group" aria-label={title}>
      <p className="hc-medium-semibold">{title}</p>
      <p className="hc-small hc-muted">{body}</p>
      <div className="hc-support-actions">
        <Button size="small" variant="destructive" onClick={onConfirm}>
          {label}
        </Button>
        <Button size="small" variant="secondary" onClick={() => setPending(null)}>
          Cancel
        </Button>
      </div>
    </div>
  );

  const accountButtons = (p: PersonNow) => {
    const you = p.id === 'dana-ortiz';
    const canReinstate = p.status === 'suspended' || p.status === 'suspended-auto' || p.status === 'deactivated';
    const canDeactivate = !you && (p.status === 'active' || p.status === 'warned' || p.status === 'locked');
    const inVerification = p.status === 'verifying' || p.status === 'documents' || p.status === 'rejected';
    return (
      <div className="hc-support-actions">
        {p.type !== 'Staff' && (
          <Button size="small" variant="secondary" to={adminPath('AD27', `?user=${p.id}&from=users`)}>
            View as user
          </Button>
        )}
        {inVerification && (
          <Button size="small" variant="secondary" to={adminPath('AD05', `?vendor=${p.id}&from=users`)}>
            Open verification
          </Button>
        )}
        {p.status === 'deletion' && (
          <Button size="small" variant="secondary" to={adminPath('AD15', '?from=users')}>
            Open privacy request
          </Button>
        )}
        {canReinstate && (
          <Button
            size="small"
            onClick={() =>
              act(
                p,
                p.status === 'suspended-auto'
                  ? `Reinstated ${p.name}. Their paused job goes back on the schedule; the insurance re-check runs again tonight.`
                  : `Reinstated ${p.name}. They can sign in again and are told by email.`,
                'active',
                p.proposal ? null : undefined,
              )
            }
          >
            Reinstate
          </Button>
        )}
        {canDeactivate && (
          <Button size="small" variant="secondary" onClick={() => setPending({ id: p.id, kind: 'deactivate' })}>
            Deactivate
          </Button>
        )}
        {p.changed && (
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              setAccountStatus(p.id, null, null);
              setPending(null);
              setNote(`Undid this visit’s change to ${p.name.replace(/\.$/, '')}.`);
            }}
          >
            Undo
          </Button>
        )}
      </div>
    );
  };

  const statusLine = (p: PersonNow): string | null => {
    if (p.status === 'deactivated-user') return 'Deactivated at their request: it turns back on when they sign in again.';
    if (p.status === 'deletion') return 'Deletion is scheduled from a privacy request and runs when the open job settles.';
    if (p.status === 'suspended-auto') return 'General liability lapsed Nov 15; the insurance re-check suspended the account automatically.';
    if (p.status === 'locked') return 'Locked out of sign-in; support is checking identity on #48190.';
    if (p.id === 'dana-ortiz') return 'This is your account.';
    return null;
  };

  const table = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad02-table">
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Status</th>
            <th scope="col">Open items</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((p) => {
            const expanded = p.id === open;
            const pill = STATUS_PILL[p.status];
            const index = all.findIndex((x) => x.id === p.id);
            const facts: Fact[] = [
              ['Email', p.email],
              ['Phone', p.phone],
              ['ID', accountId(p, index)],
              p.place,
              ['Plan', p.plan],
              ['Joined', p.joined],
            ];
            const line = statusLine(p);
            return (
              <Fragment key={p.id}>
                <tr className={expanded ? 'is-current' : undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-admin-cell hc-ad02-account"
                      aria-expanded={expanded}
                      aria-controls={`hc-ad02-${p.id}`}
                      onClick={() => toggle(p.id)}
                    >
                      <span>{p.name}</span>
                      <span className="hc-small hc-muted">{[p.type, p.metro, p.detail].filter(Boolean).join(' · ')}</span>
                    </button>
                  </th>
                  <td className="hc-admin-nowrap">
                    <StatusPill label={pill.label} tone={pill.tone} />
                  </td>
                  <td>{p.openItems}</td>
                </tr>
                {expanded && (
                  <tr id={`hc-ad02-${p.id}`} className="hc-ad02-detail is-current">
                    <td colSpan={3}>
                      <div className="hc-ad02-detail__body">
                        <dl className="hc-ad02-facts">
                          {facts.map(([k, v]) => (
                            <div key={k}>
                              <dt className="hc-small hc-muted">{k}</dt>
                              <dd className="hc-medium-semibold">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        {line && <p className="hc-small hc-muted">{line}</p>}
                        {p.proposal && isOpenProposal(p) && proposalPanel(p)}
                        {pending?.id === p.id &&
                          pending.kind === 'deactivate' &&
                          confirmBox(
                            `Deactivate ${p.name}?`,
                            'They’re signed out and can’t sign in. Nothing is deleted, and Reinstate turns the account back on.',
                            'Deactivate',
                            () => act(p, `Deactivated ${p.name}. They’re signed out and told by email.`, 'deactivated', p.proposal ? null : undefined),
                          )}
                        {accountButtons(p)}
                        <p className="hc-small hc-muted">
                          Admins never suspend without a T&amp;S proposal; only a failed license or insurance re-check suspends automatically. Deletion is
                          the user’s choice or a privacy request.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const body = () => {
    if (screenState === 'loading')
      return (
        <div className="hc-support__stack" aria-busy>
          <SkeletonCard avatar={false} label="Loading accounts" />
          <SkeletonCard avatar={false} label="Loading accounts" />
          <SkeletonCard avatar={false} label="Loading accounts" />
        </div>
      );
    if (screenState === 'error')
      return <StateBlock kind="error" title="Couldn’t load accounts" body="Check your connection and try again. Nothing was lost." onAction={() => setScreenState('default')} />;
    if (!shown.length)
      return q ? (
        <StateBlock title="No accounts found" body={`Nothing matches “${query.trim()}”. Try a name, email, phone, address or ID.`} actionLabel="Clear search" onAction={() => setQuery('')} />
      ) : (
        <StateBlock title="No accounts here" body="Accounts in this group show up here." />
      );
    return table;
  };

  return (
    <AdminPage
      active="people"
      breadcrumb={useAdminCrumb('User management')}
      title="User management"
      subtitle="Search any homeowner, vendor or staff account · suspend, reinstate or deactivate"
    >
      <div className="hc-ad02-find">
        <Input label="Search" type="search" placeholder="Name, email, phone, address or ID" value={query} onValueChange={setQuery} />
        <ChipGroup aria-label="Filter accounts">
          {FILTERS.map((f) => (
            <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
              {f === 'All' ? f : `${f} · ${count(f)}`}
            </Chip>
          ))}
        </ChipGroup>
      </div>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      {body()}
    </AdminPage>
  );
}

/** The account ID support and admins search by, e.g. V-10400 */
const accountId = (p: PersonNow, index: number) => `${PREFIX[p.type]}-${10400 + index}`;

/** Everything search looks at: name, email, phone, address or area, ID, type, metro and the muted line */
const haystack = (p: PersonNow, index: number) =>
  [p.name, p.email, p.phone, p.phone.replace(/-/g, ''), p.place[1], accountId(p, index), p.type, p.metro, p.detail ?? '', p.plan].join(' ').toLowerCase();
