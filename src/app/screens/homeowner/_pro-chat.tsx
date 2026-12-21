import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { UserBubble } from '../../../components/UserBubble/UserBubble';
import { useNavigate } from 'react-router-dom';
import { usePrototype } from '../../prototype/PrototypeContext';
import { screenPath } from '../../prototype/journeys';
import { DialogClose } from '../../shells/DialogClose';
import { canUndoNotSelected, convoState, ensureQuoteConvo, getConvo, messagesOf, OWNER, registerParty, replyLater, sendMessage, undoNotSelected, useMessagesChanged } from '../../messages/store';
import { ConvoSummary } from '../../messages/MessagesView';
import { type Outreach } from './_finding-pros';
import './_pro-chat.css';

/**
 * Review change: the chat with a pro, in a modal (web: a dialog over the dimmed page; mobile: a bottom sheet). Message
 * opens it on Finding pros (C48, each pro card) and on the pro's page (C74); it was only on C74. Moved here from
 * C74-request-thread.tsx.
 */

type Message = { id: number; from: 'user' | 'vendor' | 'agent'; text: string };

/** The chat as in Figma: Saguaro Air Pros (also the pro when none is given, e.g. from the journey or C15 / C49) */
export const SAGUARO = 'saguaro-air';
const saguaroChat: Message[] = [
  { id: 1, from: 'vendor', text: 'Hi! Is the outside unit making any clicking or humming sounds?' },
  { id: 2, from: 'user', text: 'No clicking, just warm air upstairs.' },
  { id: 3, from: 'agent', text: 'I’ve added the model and last service date to the brief so they have it.' },
];

export const byEmail = (pro: Outreach) => pro.meta.startsWith('Not on HouseCue');

/**
 * Other pros get a short opening built from their card: what they quoted, or that they haven't quoted yet; pros not on
 * HouseCue are messaged by email through the agent.
 */
function openingChat(pro: Outreach): Message[] {
  if (pro.id === SAGUARO) return saguaroChat;
  const chat: Message[] = [];
  if (byEmail(pro)) {
    chat.push({ id: 1, from: 'agent', text: `${pro.name} isn’t on HouseCue, so I’ll send your messages by email and add their replies here.` });
  }
  if (pro.quote) {
    chat.push({
      id: 2,
      from: 'vendor',
      text: `Thanks for the request! My quote is $${pro.quote.price} for ${pro.quote.covers.replace(' · ', ', ').replace(/^./, (c) => c.toLowerCase())}. The earliest I can come out is ${pro.quote.earliest}.`,
    });
  } else if (pro.status === 'Viewed') {
    chat.push({ id: 2, from: 'agent', text: `${pro.name} saw your request at 10:40 AM but hasn’t quoted yet. A quick message can help them quote.` });
  } else {
    chat.push({ id: 2, from: 'agent', text: `${pro.name} hasn’t replied yet. I emailed them at 9:14 AM and follow up at 3:14 PM.` });
  }
  return chat;
}

/**
 * The modal: title, how messages reach the pro, the thread (it scrolls), then the message box. The cursor starts in the
 * message box; ×, Esc or a click outside closes it and focus goes back to the button that opened it; Tab stays inside.
 */
export function ProChatDialog({ pro, job = 'AC repair', onClose }: { pro: Outreach; /** The request (prosForTask's job): AC repair is Q-3104 */ job?: string; onClose: () => void }) {
  useMessagesChanged();
  const { device } = usePrototype();
  const navigate = useNavigate();
  // Review change: the chat is the one in Messages (messages/store.ts): this pro's chat, the request's conversation
  const [ids] = useState(() => {
    registerParty(pro.id, { name: pro.name, role: 'pro', sub: pro.trade ?? 'Heating and cooling' });
    const ac = job === 'AC repair';
    const quote = ac ? 'Q-3104' : `Q-${3200 + ([...job].reduce((a, c) => a + c.charCodeAt(0), 0) % 700)}`;
    const opening = openingChat(pro).map((m) => ({ from: m.from === 'vendor' ? pro.id : m.from === 'user' ? OWNER : 'agent', text: m.text }));
    return ensureQuoteConvo(pro.id, quote, ac ? 'AC not cooling' : job, opening);
  });
  const convo = getConvo(ids.convoId);
  const messages = messagesOf(ids.chatId, OWNER).filter((m) => m.convoId === ids.convoId);
  const active = convo ? convoState(convo).active : true;
  const [draft, setDraft] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Scroll the thread box (not the page behind it) to the newest message
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages.length]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    inputRef.current?.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    sendMessage(ids.chatId, ids.convoId, OWNER, text);
    setDraft('');
    replyLater(ids.chatId, ids.convoId, pro.id);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
    }
    // Keep Tab inside the dialog
    if (e.key === 'Tab' && panelRef.current) {
      const els = [...panelRef.current.querySelectorAll<HTMLElement>('input, button:not(:disabled)')];
      const i = els.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        els[els.length - 1]?.focus();
      } else if (!e.shiftKey && i === els.length - 1) {
        e.preventDefault();
        els[0]?.focus();
      }
    }
  };

  return (
    <div className={`hc-edit-dialog hc-edit-dialog--${device}`} onKeyDown={onKeyDown}>
      <button type="button" className="hc-edit-dialog__scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div
        ref={panelRef}
        className="hc-edit-dialog__panel hc-edit-dialog__panel--wide hc-pro-chat"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hc-pro-chat-title"
      >
        {device === 'mobile' && <span className="hc-edit-dialog__grabber" aria-hidden />}
        <DialogClose onClick={onClose} />
        <div className="hc-edit-dialog__head">
          <h2 id="hc-pro-chat-title" className="hc-h4">
            Message {pro.name}
          </h2>
          <p className="hc-medium hc-muted">
            {byEmail(pro) ? 'Not on HouseCue: your agent sends your messages by email.' : 'On HouseCue: they usually reply within 2 hours.'}
          </p>
          {/* Review change: this request's conversation in the pro's chat in Messages, with its status */}
          {convo && (
            <p className="hc-small hc-pro-chat__convo">
              <span>
                {convo.title} · {convo.quote}
              </span>
              <ConvoSummary convo={convo} />
              <Button variant="link" size="small" onClick={() => navigate(`${screenPath('C19')}?chat=${ids.chatId}&c=${ids.convoId}`)}>
                Open in Messages
              </Button>
            </p>
          )}
        </div>
        <div className="hc-pro-chat__thread" ref={threadRef}>
          <div className="hc-pro-chat__messages">
            <Banner>Your phone number stays private unless you share it. Your agent sees this chat.</Banner>
            {messages.map((m) =>
              m.from === OWNER ? (
                <UserBubble key={m.id}>{m.text}</UserBubble>
              ) : m.from === 'system' ? (
                <p key={m.id} className="hc-small hc-muted hc-pro-chat__system">
                  {m.text}
                </p>
              ) : (
                <AgentCard key={m.id} name={m.from === pro.id ? pro.name : undefined}>
                  {m.text}
                </AgentCard>
              ),
            )}
          </div>
        </div>
        {!active && convo && (
          <div className="hc-pro-chat__closed" role="status">
            <p className="hc-small">{convo.status === 'not-selected' ? `You chose another pro. Reason sent: “${convo.reason}”` : 'This conversation is read-only.'}</p>
            {canUndoNotSelected(convo) && (
              <Button variant="secondary" size="small" onClick={() => undoNotSelected(convo.id)}>
                Undo Not Selected
              </Button>
            )}
          </div>
        )}
        {active && (
        <form className="hc-pro-chat__composer" onSubmit={send}>
          <input
            ref={inputRef}
            className="hc-pro-chat__input"
            placeholder="Message"
            aria-label={`Message ${pro.name}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          {device === 'mobile' && (
            <button type="button" className="hc-pro-chat__mic" aria-label="Record a voice message" disabled>
              <span className="hc-pro-chat__mic-icon" aria-hidden />
            </button>
          )}
          <Button type="submit">Send</Button>
        </form>
        )}
      </div>
    </div>
  );
}
