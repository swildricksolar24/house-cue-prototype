import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { RowLink, SupportPage, supportPath, ticketPath } from './_console';
import { assignToMe, slaPill, useTickets, type Channel, type Ticket } from './_support-data';
import './SS03-ticket-inbox.css';

const FILTERS = ['All', 'Chat', 'Email', 'Call-back', 'Unassigned'] as const;
type Filter = (typeof FILTERS)[number];
const matches = (t: Ticket, f: Filter) => f === 'All' || (f === 'Unassigned' ? t.assignee === 'Unassigned' : t.channel === f);
const CHANNEL_TONE: Record<Channel, StatusTone> = { Chat: 'info', Email: 'neutral', 'Call-back': 'warning', Form: 'neutral' };

/**
 * SS03 Ticket inbox — Figma web 214:549 (J3 Support, SW2). Chat, email and call-back requests in one list, most
 * urgent first, with filters and their counts. A row opens Ticket detail (SS04). Assign gives you the most urgent
 * unassigned ticket (it then shows in My queue); Pick up next opens the most urgent ticket that's yours or unassigned.
 * Review change: the filter counts count the rows (Figma: All · 64 over four rows); the inbox holds your queue's
 * tickets too (Assignee: You); Metro and Lang share a column (Figma: two), so the table fits the 1024px area the other
 * users' pages use.
 */
export default function TicketInbox(_: ScreenProps) {
  const navigate = useNavigate();
  const { tickets } = useTickets();
  const [filter, setFilter] = useState<Filter>('All');
  const [assigned, setAssigned] = useState<string | null>(null);
  const shown = tickets.filter((t) => matches(t, filter));
  const unassigned = tickets.filter((t) => t.assignee === 'Unassigned');
  const next = tickets.find((t) => t.assignee === 'You' || t.assignee === 'Unassigned');

  return (
    <SupportPage
      active="queue"
      breadcrumb={<ConsoleBreadcrumb parent="My queue" parentTo={supportPath('SS02')} current="Ticket inbox" />}
      title="Ticket inbox"
      subtitle="Chat, email and call-back requests in one list"
      actions={
        <>
          {/* Review change: the way to the Escalations queue (SS15), whose breadcrumb is Ticket inbox / Escalations queue */}
          <Button variant="secondary" to={supportPath('SS15', '?from=inbox')}>
            Escalations
          </Button>
          <Button
            variant="secondary"
            disabled={!unassigned.length}
            title={unassigned.length ? 'Assign the most urgent unassigned ticket to you' : 'Nothing unassigned'}
            onClick={() => {
              assignToMe(unassigned[0].id);
              setAssigned(unassigned[0].id);
            }}
          >
            Assign
          </Button>
          <Button onClick={() => next && navigate(ticketPath(next.id, 'inbox'))} disabled={!next}>
            Pick up next
          </Button>
        </>
      }
    >
      {assigned && (
        <Banner tone="success" onClose={() => setAssigned(null)}>
          #{assigned} is assigned to you and is in My queue.
        </Banner>
      )}
      <ChipGroup>
        {FILTERS.map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f} · {tickets.filter((t) => matches(t, f)).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-ss03-table">
          <thead>
            <tr>
              <th scope="col">Channel</th>
              <th scope="col">Requester</th>
              <th scope="col">Type</th>
              <th scope="col">Metro · Lang</th>
              <th scope="col">SLA</th>
              <th scope="col">Assignee</th>
              <th scope="col">Linked</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => {
              const sla = slaPill(t);
              return (
                <tr key={t.id}>
                  <td>
                    <StatusPill label={t.channel} tone={CHANNEL_TONE[t.channel]} />
                  </td>
                  <td>
                    <RowLink to={ticketPath(t.id, 'inbox')}>{t.requester}</RowLink>
                  </td>
                  <td>{t.type}</td>
                  <td>
                    {t.metro} · {t.lang}
                  </td>
                  <td>
                    <StatusPill label={sla.label} tone={sla.tone} />
                  </td>
                  <td>{t.assignee}</td>
                  <td>{t.linked}</td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="hc-muted">
                  No tickets match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SupportPage>
  );
}
