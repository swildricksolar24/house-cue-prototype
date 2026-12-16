import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  AGENT_ACTIONS,
  killSwitchSummary,
  setActionReviewed,
  useAgentReviews,
  useKillSwitch,
  type ActionCategory,
  type AgentAction,
} from './_agent-data';
import './AD10-agent-action-audit-log.css';

type Filter = 'all' | ActionCategory | 'flagged';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'Outreach', label: 'Outreach' },
  { key: 'Bookings', label: 'Bookings' },
  { key: 'Payments', label: 'Payments' },
  { key: 'Claims', label: 'Claims' },
  { key: 'Negotiation', label: 'Negotiation' },
  { key: 'flagged', label: 'Flagged' },
];

const from = 'from=audit';

/**
 * AD10 Agent action audit log — Figma web 215:3707 (J4 Admin, AI agent). Every action and outreach by homeowners’ AI
 * agents, with the rule it used and the outcome; filter chips; each action opens under its row with what it did and
 * why. Nav: AI agent (this is the nav item's landing page).
 * Review change (redesign for the ~726px content column): Figma's six columns (Time, Home, Action, Channel, Rule used,
 * Outcome) become four: Time, the action with "Home · Channel" as a muted line under it, Rule used, Outcome.
 * Review change: Figma draws four rows and "Flagged · 4" with one flagged row. Ten more actions fill the log so every
 * chip has rows and the four flags are real; they are the same events the rest of the console shows: A-5512, the
 * dryer vent cleaning the agent booked in the wrong slot for Goldie Wilson (#48199, J-20948, Nov 19, so it sits above
 * Figma's Nov 18 rows), Marty McFly's water heater repair (J-20931) and trip fee (J-20917, #48213), and the AI ruling on
 * J-19004 that went to appeal (AD09). Figma's four rows are kept verbatim.
 * Review change: every chip carries its count from the rows ("Outreach · 4"; Figma counts only Flagged). Flagged
 * counts the flags not yet reviewed, so it goes down as you review them.
 * Review change (no frame for the detail): a row opens under itself (or with ?action=A-5512): the action ID,
 * homeowner, job, vendor, approval and follow-up, then the agent's own reasoning ("Why"). Its buttons: View as user
 * (AD27), Open dispute (AD09, for J-19004), Agent policy (AD11). A flagged action also gets Mark reviewed (the pill
 * reads "Reviewed: …" and it leaves Flagged, with Undo) and a halt button that opens the Agent kill switch (AD24) with
 * that home, or voice calls for the missed disclosure, already chosen.
 * Review change: Export opens Reports and exports (AD21), as on the ledger. While the agent is halted (AD24), a banner
 * over the chips says so and links to the kill switch.
 * Review change: no Empty, Loading or Error frames are drawn; ?state=empty / loading / error show the table area's
 * state as on the other admin lists, and Try again reloads.
 */
export default function AgentActionAuditLog(_: ScreenProps) {
  const [params, setParams] = useSearchParams();
  const { screenState, setScreenState } = usePrototype();
  const reviews = useAgentReviews();
  const killSwitch = useKillSwitch();
  const [filter, setFilter] = useState<Filter>('all');
  const open = params.get('action');

  const rows = screenState === 'empty' ? [] : AGENT_ACTIONS;
  const isFlagged = (a: AgentAction) => !!a.flagged && !reviews[a.id];
  const count = (f: Filter) => (f === 'all' ? rows.length : f === 'flagged' ? rows.filter(isFlagged).length : rows.filter((a) => a.category === f).length);
  const shown = rows.filter((a) => (filter === 'all' ? true : filter === 'flagged' ? isFlagged(a) : a.category === filter));

  const toggle = (id: string) => {
    const next = new URLSearchParams(params);
    if (open === id) next.delete('action');
    else next.set('action', id);
    setParams(next, { replace: true });
  };

  const outcome = (a: AgentAction) =>
    a.flagged && reviews[a.id] ? (
      <StatusPill label={a.outcome.label.replace('Flagged', 'Reviewed')} tone="neutral" />
    ) : (
      <StatusPill label={a.outcome.label} tone={a.outcome.tone} />
    );

  const detail = (a: AgentAction) => {
    const facts: [string, string][] = [
      ['Action', `${a.id} · ${a.category}`],
      ['Homeowner', a.address === 'Tucson' ? a.homeowner : `${a.homeowner} · ${a.address}`],
      ['Job', a.job ?? '—'],
      ['Vendor', a.vendor ?? '—'],
      ['Approval', a.approval],
      ['Follow-up', a.followUp ?? 'None'],
    ];
    const reviewed = a.flagged && reviews[a.id];
    return (
      <div className="hc-ad10-detail__body">
        <dl className="hc-ad10-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="hc-small hc-muted">{k}</dt>
              <dd className="hc-medium-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="hc-ad10-why">
          <h3 className="hc-small hc-muted">Why</h3>
          <p className="hc-medium">{a.why}</p>
        </div>
        {reviewed && (
          <div className="hc-ad10-done">
            <p className="hc-small hc-muted">Reviewed by you · the flag is cleared and logged to the System audit log.</p>
            <Button size="small" variant="tertiary" onClick={() => setActionReviewed(a.id, false)}>
              Undo
            </Button>
          </div>
        )}
        <div className="hc-support-actions">
          {a.flagged && !reviewed && (
            <Button size="small" onClick={() => setActionReviewed(a.id, true)}>
              Mark reviewed
            </Button>
          )}
          {a.flagged && !reviewed && a.halt && (
            <Button size="small" variant="secondary" to={adminPath('AD24', `?${from}${a.halt}`)}>
              {a.halt.includes('channel=voice') ? 'Halt voice calls' : 'Halt agent for this home'}
            </Button>
          )}
          {a.disputeCase && (
            <Button size="small" variant="secondary" to={adminPath('AD09', `?case=${a.disputeCase}&${from}`)}>
              Open dispute
            </Button>
          )}
          {a.personId && (
            <Button size="small" variant="secondary" to={adminPath('AD27', `?user=${a.personId}&${from}`)}>
              View as user
            </Button>
          )}
          <Button size="small" variant="tertiary" to={adminPath('AD11', `?${from}`)}>
            Agent policy
          </Button>
        </div>
      </div>
    );
  };

  const table = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad10-table">
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Action</th>
            <th scope="col">Rule used</th>
            <th scope="col">Outcome</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((a) => {
            const expanded = a.id === open;
            return (
              <Fragment key={a.id}>
                <tr className={expanded ? 'is-current' : undefined}>
                  <th scope="row" className="hc-admin-nowrap">
                    {a.time}
                  </th>
                  <td>
                    <button
                      type="button"
                      className="hc-support-table__select hc-admin-cell hc-ad10-action"
                      aria-expanded={expanded}
                      aria-controls={`hc-ad10-${a.id}`}
                      onClick={() => toggle(a.id)}
                    >
                      <span>{a.action}</span>
                      <span className="hc-small hc-muted">
                        {a.home} · {a.channel}
                      </span>
                    </button>
                  </td>
                  <td>{a.rule}</td>
                  <td>{outcome(a)}</td>
                </tr>
                {expanded && (
                  <tr id={`hc-ad10-${a.id}`} className="hc-ad10-detail is-current">
                    <td colSpan={4}>{detail(a)}</td>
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
          <SkeletonCard avatar={false} label="Loading the audit log" />
          <SkeletonCard avatar={false} label="Loading the audit log" />
          <SkeletonCard avatar={false} label="Loading the audit log" />
        </div>
      );
    if (screenState === 'error')
      return (
        <StateBlock
          kind="error"
          title="Couldn’t load the audit log"
          body="Check your connection and try again. Nothing was lost."
          onAction={() => setScreenState('default')}
        />
      );
    if (!rows.length) return <StateBlock title="No agent actions yet" body="Every action and outreach by homeowners’ AI agents shows up here." />;
    if (!shown.length)
      return <StateBlock title={filter === 'flagged' ? 'No flagged actions' : 'No actions here'} body={filter === 'flagged' ? 'Every flag has been reviewed.' : 'Try another filter.'} />;
    return table;
  };

  const halted = killSwitch.halted ? killSwitchSummary(killSwitch) : null;

  return (
    <AdminPage
      active="ai-agent"
      breadcrumb={useAdminCrumb('Agent action audit log')}
      title="Agent action audit log"
      subtitle="Every action and outreach by homeowners’ AI agents"
      actions={
        <Button variant="secondary" to={adminPath('AD21', `?${from}`)}>
          Export
        </Button>
      }
    >
      {halted && (
        <Banner tone="warning" title={halted.text}>
          Queued actions in the halted scope are paused.{' '}
          <Link className="hc-link" to={adminPath('AD24', `?${from}`)}>
            Agent kill switch
          </Link>
        </Banner>
      )}
      <ChipGroup aria-label="Filter agent actions">
        {FILTERS.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label} · {count(f.key)}
          </Chip>
        ))}
      </ChipGroup>
      {body()}
    </AdminPage>
  );
}
