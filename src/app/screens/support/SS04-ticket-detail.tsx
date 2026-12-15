import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import type { ScreenProps } from '../registry';
import { NEXT_BATCH, SupportPage, supportPath, SupportThread } from './_console';
import { escalateTicket, LIVE_CHATS, requestRefund, resolveTicket, sendReply, ticketById, TICKETS, useSupportState } from './_support-data';
import './SS04-ticket-detail.css';

const RESOLUTIONS = [
  'Answered · no change',
  'Refund requested',
  'Credit applied',
  'Rebooked',
  'Account recovered',
  'Passed to a pro',
];

/** Where the breadcrumb returns: the page the ticket was opened from */
const FROM: Record<string, { label: string; to: (ticket: string, job: string | null) => string }> = {
  queue: { label: 'My queue', to: () => supportPath('SS02') },
  inbox: { label: 'Ticket inbox', to: () => supportPath('SS03') },
  chat: { label: 'Live chat workspace', to: (t) => supportPath('SS05', `?ticket=${t}`) },
  customer: { label: 'Customer 360', to: () => supportPath('SS06', '?person=palm') },
  job: { label: 'Job timeline', to: (_, job) => supportPath('SS08', job ? `?job=${job}` : '') },
};

/**
 * SS04 Ticket detail — Figma web 214:1253 (J3 Support, SW2–SW4). The agent's handoff summary, the conversation and a
 * reply box; on the right the linked records and the actions. Opened with ?ticket= (default #48213, as drawn); the
 * breadcrumb returns to where it was opened (?from=, review change: Figma "Support / Ticket detail").
 * - Reply sends a message (Enter or Send). Escalate passes the ticket to the senior queue; Resolve needs a resolution
 *   code. Both take it off My queue and the inbox for this visit.
 * - Request refund sends the request for a senior's approval on the Refund and credit tool (SS10), linked from the note.
 *   Identity check opens the Identity verification panel (SS20) on the account recovery ticket (#48190); other tickets
 *   don't need one. View as user isn't in the prototype.
 * - Linked records open the job's timeline (SS08), Customer 360 (SS06) and Vendor 360 (SS07).
 */
export default function TicketDetail(_: ScreenProps) {
  const [params] = useSearchParams();
  const ticket = ticketById(params.get('ticket')) ?? TICKETS[1];
  const from = FROM[params.get('from') ?? ''];
  const state = useSupportState();
  const [reply, setReply] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const replies = state.replies[ticket.id] ?? [];
  const resolved = state.resolved[ticket.id];
  const escalated = state.escalated.includes(ticket.id);
  const refunded = state.refunds.includes(ticket.id);
  const closed = !!resolved || escalated;
  const back = from ?? FROM.queue;

  const send = () => {
    if (!reply.trim()) return;
    sendReply(ticket.id, reply.trim());
    setReply('');
  };

  return (
    <SupportPage
      active="conversations"
      breadcrumb={
        from ? (
          <ConsoleBreadcrumb parent={from.label} parentTo={from.to(ticket.id, params.get('job'))} current="Ticket detail" />
        ) : (
          <ConsoleBreadcrumb parent="Support" parentTo={supportPath('SS02')} current="Ticket detail" />
        )
      }
      title={`#${ticket.id} · ${ticket.title}`}
      subtitle={`${ticket.requesterName ?? ticket.requester} · ${ticket.metro} · ${ticket.lang} · ${ticket.channel.toLowerCase()} · SLA ${
        ticket.slaLabel ?? (ticket.sla < 60 ? `${ticket.sla} min` : `${Math.round(ticket.sla / 60)} h`)
      }`}
      actions={
        !closed && (
          <>
            <Button variant="secondary" onClick={() => escalateTicket(ticket.id)}>
              Escalate
            </Button>
            <Button
              onClick={() => {
                if (!code) return setCodeError(true);
                resolveTicket(ticket.id, code);
              }}
            >
              Resolve
            </Button>
          </>
        )
      }
    >
      {closed && (
        <Banner tone="success" title={resolved ? 'Resolved' : 'Escalated to the senior queue'}>
          {resolved ? `Resolution code: ${resolved}. ` : 'A senior agent picks it up next. '}
          <Link to={back.to(ticket.id, params.get('job'))}>Back to {back.label.toLowerCase()}</Link>
        </Banner>
      )}
      <div className="hc-support__cols">
        <div className="hc-support__col">
          <Card gap={2}>
            <h2 className="hc-large-bold">Agent handoff summary</h2>
            <p className="hc-medium">{ticket.summary}</p>
            <p className="hc-small hc-muted">{ticket.tried}</p>
          </Card>
          <SupportThread messages={[...ticket.messages, ...replies.map((text) => ({ from: 'You', text }))]} />
          {!closed && (
            <form
              className="hc-support-reply"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <Input label="Reply" placeholder="Write a reply · canned replies (/)" value={reply} onValueChange={setReply} />
              <Button type="submit" variant="secondary" disabled={!reply.trim()}>
                Send
              </Button>
            </form>
          )}
        </div>
        <div className="hc-support__side">
          <Card gap={4}>
            <h2 className="hc-large-bold">Linked records</h2>
            <ul className="hc-support-records">
              {ticket.records.map((r) => {
                const to =
                  r.to === 'job'
                    ? supportPath('SS08', `?job=${r.job}&from=ticket&ticket=${ticket.id}`)
                    : r.to === 'customer'
                      ? supportPath('SS06', `?from=ticket&ticket=${ticket.id}`)
                      : r.to === 'vendor'
                        ? supportPath('SS07', `?from=ticket&ticket=${ticket.id}`)
                        : undefined;
                return (
                  <li key={r.title} className="hc-support-record">
                    <span className="hc-support-record__icon" aria-hidden>
                      <Icon name="check" size={16} />
                    </span>
                    <span className="hc-support-record__text">
                      {to ? <Link to={to}>{r.title}</Link> : <span className="hc-medium-semibold">{r.title}</span>}
                      <span className="hc-small hc-muted">{r.meta}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card gap={3}>
            <h2 className="hc-large-bold">Actions</h2>
            {refunded && (
              <Banner tone="info">
                Refund requested. A senior agent approves it; you can’t approve your own request.{' '}
                <Link to={supportPath('SS10', `?from=ticket&ticket=${ticket.id}`)}>Open refunds</Link>
              </Banner>
            )}
            <div className="hc-ss04-actions">
              <Button variant="secondary" disabled={refunded || closed} onClick={() => requestRefund(ticket.id)}>
                {refunded ? 'Refund requested' : 'Request refund'}
              </Button>
              <Button
                variant="secondary"
                disabled={ticket.type !== 'Recovery' || closed}
                title={ticket.type !== 'Recovery' ? 'For account recovery tickets' : undefined}
                to={ticket.type === 'Recovery' && !closed ? supportPath('SS20', `?ticket=${ticket.id}&from=ticket`) : undefined}
              >
                Identity check
              </Button>
              <Button variant="secondary" disabled title={NEXT_BATCH}>
                View as user
              </Button>
            </div>
            {!closed && (
              <Select
                label="Resolution code"
                hideLabel
                placeholder="Resolution code"
                value={code}
                onValueChange={(v) => {
                  setCode(v);
                  setCodeError(false);
                }}
                options={RESOLUTIONS.map((r) => ({ value: r, label: r }))}
                error={codeError ? 'Choose a resolution code to resolve' : undefined}
              />
            )}
            <p className="hc-small hc-muted">Refunds go to SS10 for approval. Agents can’t approve their own requests.</p>
            {/* Review change: the way to Live chats (SS05), whose breadcrumb is Ticket detail / Live chat workspace */}
            {!closed && LIVE_CHATS.some((c) => c.ticket === ticket.id) && (
              <Button variant="secondary" size="small" to={supportPath('SS05', `?ticket=${ticket.id}&from=ticket`)}>
                Open in live chats
              </Button>
            )}
          </Card>
        </div>
      </div>
    </SupportPage>
  );
}
