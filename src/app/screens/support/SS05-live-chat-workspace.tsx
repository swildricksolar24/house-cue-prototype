import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import type { ScreenProps } from '../registry';
import { SupportPage, supportPath, ticketPath, SupportThread } from './_console';
import { CANNED, CHAT_CUSTOMER, LIVE_CHATS, sendReply, ticketById, useSupportState } from './_support-data';
import './SS05-live-chat-workspace.css';

const MAX_CHATS = 4;
/** A wait longer than this (minutes:seconds) shows in the warning colour */
const LONG_WAIT = 120;
const seconds = (wait: string) => wait.split(':').reduce((t, n) => t * 60 + Number(n), 0);
const initials = (who: string) => (who === 'Homeowner' ? 'H' : who.split(' ').slice(0, 2).map((w) => w[0]).join(''));

/**
 * SS05 Live chat workspace — Figma web 214:1482 (J3 Support, SW2). The chats you hold (with how long each has waited),
 * the selected conversation and a reply box, the canned replies (EN / ES) and the customer's details.
 * Review change (layout): one chat workspace card for the 1024px area, as in a messaging app: the chats are a rail on the
 * left; the conversation's header has the ticket, the customer's details on one line, Customer 360 and Open ticket; the
 * messages fill the height and scroll; the canned replies are chips above the reply box (Figma: three columns at 1440,
 * with the canned replies and the customer in cards on the right).
 * - A chat in the list opens it here (?ticket=); its title opens Ticket detail (SS04). Chats resolved or escalated on
 *   Ticket detail leave the list; the subtitle counts the rest.
 * - A canned reply goes into the reply box to edit and send; the language starts as the chat's.
 * - Pause new chats stops new chats coming to you (the subtitle says so); Resume undoes it.
 * Breadcrumb: Ticket detail / Live chats when opened from a ticket (Figma), else Support / Live chats.
 * Review change (redesign 2): each chat in the rail shows who (initials, name), the ticket and topic, the last message
 * and how long they've waited (a wait over 2 min in the warning colour); the rail's head shows your 4 chat slots, and
 * Pause new chats moved to the rail's foot with whether you're taking new chats. The conversation's header has the
 * customer's initials; the thread starts with "Today"; "is typing" is a bubble. Quick replies (the canned replies) sit
 * on one line above the reply box, with the language and Manage.
 */
export default function LiveChatWorkspace(_: ScreenProps) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const state = useSupportState();
  const chats = LIVE_CHATS.filter((c) => !state.resolved[c.ticket] && !state.escalated.includes(c.ticket));
  const selected = chats.find((c) => c.ticket === params.get('ticket')) ?? chats[0];
  const ticket = selected ? ticketById(selected.ticket) : undefined;
  const [lang, setLang] = useState<'EN' | 'ES' | null>(null);
  const [reply, setReply] = useState('');
  const [paused, setPaused] = useState(false);
  const fromTicket = params.get('from') === 'ticket' ? ticketById(params.get('ticket')) : undefined;
  const replyLang = lang ?? ticket?.lang ?? 'EN';
  const replies = ticket ? (state.replies[ticket.id] ?? []) : [];

  const select = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('ticket', id);
    setParams(next, { replace: true });
    setLang(null);
    setReply('');
  };

  return (
    <SupportPage
      active="conversations"
      breadcrumb={
        fromTicket ? (
          <ConsoleBreadcrumb parent="Ticket detail" parentTo={ticketPath(fromTicket.id, 'chat')} current="Live chat workspace" />
        ) : (
          <ConsoleBreadcrumb parent="Support" parentTo={supportPath('SS02')} current="Live chat workspace" />
        )
      }
      title="Live chats"
      subtitle={`${chats.length} active · ${paused ? 'new chats paused' : `you can hold up to ${MAX_CHATS} at once`}`}
    >
      <Card className="hc-ss05" gap={0}>
        <nav className="hc-ss05-rail" aria-label="Your chats">
          <div className="hc-ss05-rail__head">
            <div className="hc-ss05-rail__title">
              <span className="hc-medium-semibold">Your chats</span>
              <span className="hc-small hc-muted">
                {chats.length} of {MAX_CHATS}
              </span>
            </div>
            <div className="hc-ss05-slots" role="img" aria-label={`${chats.length} of ${MAX_CHATS} chat slots in use`}>
              {Array.from({ length: MAX_CHATS }, (_, i) => (
                <span key={i} className={i < chats.length ? 'is-used' : undefined} />
              ))}
            </div>
          </div>
          <ul className="hc-ss05-rail__list">
            {chats.map((c) => {
              const t = ticketById(c.ticket)!;
              const who = t.requesterName ?? t.requester;
              const topic = c.label.split(' · ').slice(1).filter((p) => p !== 'ES').join(' · ');
              const sent = state.replies[c.ticket] ?? [];
              const last = sent.length ? { from: 'You', text: sent[sent.length - 1] } : t.messages[t.messages.length - 1];
              const long = seconds(c.wait) > LONG_WAIT;
              const current = c.ticket === selected?.ticket;
              return (
                <li key={c.ticket}>
                  <button
                    type="button"
                    className={`hc-ss05-rail__row hc-focus-ring${current ? ' is-current' : ''}`}
                    aria-current={current ? 'true' : undefined}
                    onClick={() => select(c.ticket)}
                  >
                    <span className="hc-ss05-avatar" aria-hidden>
                      {initials(who)}
                    </span>
                    <span className="hc-ss05-rail__body">
                      <span className="hc-ss05-rail__line">
                        <span className="hc-medium-semibold hc-ss05-rail__name">{who}</span>
                        <span className={`hc-small hc-ss05-rail__wait${long ? ' is-long' : ''}`} aria-label={`Waiting ${c.wait}`}>
                          {c.wait}
                        </span>
                      </span>
                      <span className="hc-small hc-muted">
                        #{c.ticket} · {topic}
                        {t.lang === 'ES' && <span className="hc-ss05-lang">ES</span>}
                      </span>
                      <span className="hc-small hc-ss05-rail__last">
                        {last.from === 'You' ? 'You: ' : ''}
                        {last.text}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!chats.length && <p className="hc-ss05-rail__empty hc-medium hc-muted">No chats right now.</p>}
          <div className="hc-ss05-rail__foot">
            <span className={`hc-small hc-ss05-status${paused ? ' is-paused' : ''}`}>{paused ? 'New chats paused' : 'Taking new chats'}</span>
            <Button variant="secondary" size="small" onClick={() => setPaused((p) => !p)}>
              {paused ? 'Resume' : 'Pause'}
            </Button>
          </div>
        </nav>

        {ticket ? (
          <section className="hc-ss05-chat" aria-label={`Chat on ticket #${ticket.id}`}>
            <header className="hc-ss05-chat__head">
              <div className="hc-ss05-chat__who">
                <span className="hc-ss05-avatar hc-ss05-avatar--large" aria-hidden>
                  {initials(ticket.requesterName ?? ticket.requester)}
                </span>
                <div className="hc-ss05-chat__name">
                  <h2 className="hc-large-bold hc-ss05-chat__title">{ticket.title}</h2>
                  <span className="hc-small hc-muted">
                    #{ticket.id} · {ticket.requesterName ?? ticket.requester} · {ticket.lang}
                  </span>
                </div>
              </div>
              
              <dl className="hc-ss05-chat__facts hc-small">
                {(CHAT_CUSTOMER[ticket.id] ?? []).map(([k, v]) => (
                  <div key={k}>
                    <dt className="hc-muted">{k}</dt>
                    <dd title={v}>{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="hc-ss05-chat__actions">
                {ticket.requester === 'Homeowner' && ticket.id === '48213' && (
                  <Button variant="secondary" size="small" onClick={() => navigate(supportPath('SS06', `?from=chat&ticket=${ticket.id}`))}>
                    Customer 360
                  </Button>
                )}
                <Button variant="secondary" size="small" to={ticketPath(ticket.id, 'chat')}>
                  Open ticket
                </Button>
              </div>
            </header>
            <div className="hc-ss05-chat__thread">
              <p className="hc-ss05-day hc-small hc-muted">Today</p>
              <SupportThread messages={[...ticket.messages, ...replies.map((text) => ({ from: 'You', text }))]} />
              {!replies.length && (
                <p className="hc-ss05-typing" aria-live="polite">
                  <span className="hc-ss05-typing__dots" aria-hidden>
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="hc-small hc-muted">{ticket.requesterName ?? ticket.requester} is typing</span>
                </p>
              )}
            </div>
            <div className="hc-ss05-compose">
              <div className="hc-ss05-canned">
                <ChipGroup aria-label="Quick replies" className="hc-ss05-canned__list">
                  {CANNED[replyLang].map((c) => (
                    <Chip key={c.title} size="small" title={c.text} onClick={() => setReply(c.text)}>
                      {c.title}
                    </Chip>
                  ))}
                </ChipGroup>
              </div>
              <form
                className="hc-support-reply"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reply.trim()) return;
                  sendReply(ticket.id, reply.trim());
                  setReply('');
                }}
              >
                <Input label="Reply" hideLabel placeholder="Type / for canned replies" value={reply} onValueChange={setReply} />
                <Button type="submit" disabled={!reply.trim()}>
                  Send
                </Button>
              </form>
              <div className="hc-ss05-compose__foot">
                <span className="hc-small hc-muted">Quick replies in</span>
                <ChipGroup aria-label="Reply language">
                  {(['EN', 'ES'] as const).map((l) => (
                    <Chip key={l} size="small" selected={replyLang === l} onClick={() => setLang(l)}>
                      {l === 'EN' ? 'English' : 'Spanish'}
                    </Chip>
                  ))}
                </ChipGroup>
                {/* Review change: the way to Macros and canned replies (SS13) */}
                <Link className="hc-small hc-ss05-canned__manage" to={supportPath('SS13', '?from=chat')}>
                  Manage
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <p className="hc-ss05-chat hc-ss05-chat--empty hc-medium hc-muted">Pick a chat from the list.</p>
        )}
      </Card>
    </SupportPage>
  );
}
