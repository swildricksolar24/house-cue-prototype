import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { UserBubble } from '../../../components/UserBubble/UserBubble';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose } from '../../shells/DialogClose';
import '../homeowner/_pro-chat.css';

/**
 * Review change: Start chat on the pro Help and support (V28) opens the chat with support in a modal (web: a dialog
 * over the dimmed page; mobile: a bottom sheet), built like the homeowner's chat with a pro (_pro-chat.tsx, same
 * styles). The ticket and its topic sit at the top (with the urgent note when Urgent is on), then a support agent
 * joins and greets the pro; each message the pro sends gets a placeholder reply. The cursor starts in the message box;
 * Close (beside Send), ×, Esc or a click outside closes it and focus goes back to the button that opened it; Tab stays inside. The chat is
 * kept while the prototype is open, so closing and reopening (Back to chat) shows the same thread.
 */

type Message = { id: number; from: 'user' | 'support'; text: string };

const AGENT = 'Dana · HouseCue support';
const REPLIES = [
  'Thanks, I’m looking at your account now.',
  'Got it. I’ll check that with the payments team and come back to you here.',
  'Thanks for the detail. That helps.',
];

let kept: { ticket: string; messages: Message[] } | null = null;

export function SupportChatDialog({
  ticket,
  topic,
  urgent,
  onClose,
}: {
  /** Ticket number shown at the top, e.g. T-20452 */
  ticket: string;
  /** Topic/Issue chosen on the page (the phone has none) */
  topic?: string;
  urgent: boolean;
  onClose: () => void;
}) {
  const { device } = usePrototype();
  const [messages, setMessages] = useState<Message[]>(() => (kept?.ticket === ticket ? kept.messages : []));
  const [draft, setDraft] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyIndex = useRef(0);

  // The agent joins a moment after the chat opens (the first time only)
  useEffect(() => {
    if (messages.length) return;
    const greeting = `Hi, I’m Dana from HouseCue support. ${topic ? `I see this is about ${topic.toLowerCase()}. ` : ''}What can I help with?`;
    const t = window.setTimeout(
      () => setMessages((m) => (m.length ? m : [{ id: Date.now(), from: 'support', text: greeting }])),
      900,
    );
    return () => window.clearTimeout(t);
    // Only on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    kept = { ticket, messages };
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [ticket, messages]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    inputRef.current?.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((m) => [...m, { id: Date.now(), from: 'user', text }]);
    setDraft('');
    const reply = REPLIES[replyIndex.current++ % REPLIES.length];
    window.setTimeout(() => setMessages((m) => [...m, { id: Date.now() + 1, from: 'support', text: reply }]), 900);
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
        aria-labelledby="hc-support-chat-title"
      >
        {device === 'mobile' && <span className="hc-edit-dialog__grabber" aria-hidden />}
        <DialogClose onClick={onClose} />
        <div className="hc-edit-dialog__head">
          <h2 id="hc-support-chat-title" className="hc-h4">
            Chat with support
          </h2>
          <p className="hc-medium hc-muted">
            Ticket {ticket}
            {topic ? ` · ${topic}` : ''} · usually replies in 5 minutes
          </p>
        </div>
        <div className="hc-pro-chat__thread" ref={threadRef}>
          <div className="hc-pro-chat__messages">
            {urgent ? (
              <Banner tone="warning" title="Urgent: safety issue on site">
                A person picks this up first. If anyone is in danger, call 911 now.
              </Banner>
            ) : (
              <Banner>Your chat is saved to Your tickets, so you can pick it up later.</Banner>
            )}
            {messages.length === 0 && (
              <p className="hc-small hc-muted" role="status">
                Connecting you to a support agent…
              </p>
            )}
            {messages.map((m) =>
              m.from === 'user' ? (
                <UserBubble key={m.id}>{m.text}</UserBubble>
              ) : (
                <AgentCard key={m.id} name={AGENT}>
                  {m.text}
                </AgentCard>
              ),
            )}
          </div>
        </div>
        <form className="hc-pro-chat__composer" onSubmit={send}>
          <input
            ref={inputRef}
            className="hc-pro-chat__input"
            placeholder="Message"
            aria-label="Message support"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          {/* Review change: a Close button beside Send, as well as the ×, Esc and a click outside */}
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button type="submit">Send</Button>
        </form>
      </div>
    </div>
  );
}
