import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { RowLink, SupportPage, supportPath, ticketPath } from './_console';
import { slaPill, useTickets, type Ticket } from './_support-data';
import './SS02-my-queue.css';

const FILTERS = ['All', 'Chat', 'Email', 'Call-back', 'Spanish'] as const;
type Filter = (typeof FILTERS)[number];
const matches = (t: Ticket, f: Filter) => f === 'All' || (f === 'Spanish' ? t.lang === 'ES' : t.channel === f);
const who = (t: Ticket) => t.requesterName ?? t.requester;

/**
 * SS02 My queue — Figma web 214:325 (J3 Support, SW2). The tickets assigned to you, oldest SLA first, with the
 * filters (All, Chat, Email, Call-back, Spanish). A row opens Ticket detail (SS04). Review change: Assigned to me and
 * Breaching within 15 min count the rows (Figma: 12 and 2 over four rows), and Resolved today goes up as you resolve
 * tickets; Median first reply stays as drawn.
 * Review change (redesign, for the 1024px area): the ticket due first is an Up next card (SLA, who, type, channel,
 * language, what it's about, the linked record) with Pick up, which opens it (Figma: Pick up next in the header, and
 * the first row highlighted). The rest follow in a table with the same roomy padding as Jobs and Disputes: the title
 * with the number and requester under it, type, channel and language in one column, SLA, linked. The filter chips
 * count their tickets. Ticket inbox and Metrics stay in the header.
 */
export default function MyQueue(_: ScreenProps) {
  const { tickets, state } = useTickets();
  const [filter, setFilter] = useState<Filter>('All');
  const mine = tickets.filter((t) => t.assignee === 'You');
  const shown = mine.filter((t) => matches(t, filter));
  const breaching = mine.filter((t) => !t.slaLabel && t.sla <= 15).length;
  const [next, ...rest] = shown;
  const nextSla = next && slaPill(next);

  return (
    <SupportPage
      active="queue"
      breadcrumb={<ConsoleBreadcrumb parent="Support" current="My queue" />}
      title="My queue"
      subtitle="Tickets assigned to you, oldest SLA first"
      actions={
        <>
          {/* Review change: the way to the Ticket inbox (SS03), whose breadcrumb is My queue / Ticket inbox; Figma has no
              link to it from here */}
          <Button variant="secondary" to={supportPath('SS03')}>
            Ticket inbox
          </Button>
          {/* Review change: the way to Support metrics (SS16) */}
          <Button variant="secondary" to={supportPath('SS16', '?from=queue')}>
            Metrics
          </Button>
        </>
      }
    >
      <div className="hc-support__tiles">
        <StatTile label="Assigned to me" value={mine.length} />
        <StatTile label="Breaching within 15 min" value={breaching} className={breaching ? 'hc-support__tile-alert' : undefined} />
        <StatTile label="Median first reply" value="4 min" meta="Target 5 min" />
        <StatTile label="Resolved today" value={9 + Object.keys(state.resolved).length} />
      </div>

      <ChipGroup aria-label="Filter my queue">
        {FILTERS.map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f} · {mine.filter((t) => matches(t, f)).length}
          </Chip>
        ))}
      </ChipGroup>

      {next ? (
        <Card className="hc-ss02-next" gap={0}>
          <div className="hc-ss02-next__main">
            <div className="hc-ss02-next__eyebrow">
              <span className="hc-small hc-ss02-next__label">Up next</span>
              <StatusPill label={nextSla.label} tone={nextSla.tone} />
            </div>
            <h2 className="hc-large-bold">
              #{next.id} · {next.title}
            </h2>
            <p className="hc-small hc-muted">
              {who(next)} · {next.type} · {next.channel} · {next.lang} · {next.metro}
            </p>
            <p className="hc-medium hc-ss02-next__summary">{next.summary}</p>
          </div>
          <div className="hc-ss02-next__side">
            <div className="hc-ss02-next__linked">
              <span className="hc-small hc-muted">Linked</span>
              <span className="hc-medium-semibold">{next.linked}</span>
            </div>
            <Button to={ticketPath(next.id, 'queue')}>Pick up</Button>
          </div>
        </Card>
      ) : (
        <Card>
          <p className="hc-medium hc-muted">
            {mine.length ? 'No tickets match this filter.' : 'Your queue is clear. Pick up a ticket from the inbox.'}
          </p>
        </Card>
      )}

      {rest.length > 0 && (
        <section className="hc-support__stack" aria-labelledby="hc-ss02-then">
          <h2 id="hc-ss02-then" className="hc-medium-semibold">
            Then · {rest.length}
          </h2>
          <div className="hc-support-table-wrap">
            <table className="hc-support-table hc-ss02-table">
              <thead>
                <tr>
                  <th scope="col">Ticket</th>
                  <th scope="col">Type</th>
                  <th scope="col">Channel</th>
                  <th scope="col">SLA</th>
                  <th scope="col">Linked</th>
                </tr>
              </thead>
              <tbody>
                {rest.map((t) => {
                  const sla = slaPill(t);
                  return (
                    <tr key={t.id}>
                      <th scope="row">
                        <RowLink to={ticketPath(t.id, 'queue')}>
                          <span className="hc-ss02-ticket">
                            <span>{t.title}</span>
                            <span className="hc-small hc-muted">
                              #{t.id} · {who(t)}
                            </span>
                          </span>
                        </RowLink>
                      </th>
                      <td>{t.type}</td>
                      <td>
                        {t.channel} · {t.lang}
                      </td>
                      <td>
                        <StatusPill label={sla.label} tone={sla.tone} />
                      </td>
                      <td>{t.linked}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SupportPage>
  );
}
