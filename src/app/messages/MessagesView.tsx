import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AgentCard } from '../../components/AgentCard/AgentCard';
import { Button } from '../../components/Button/Button';
import { Chip, ChipGroup } from '../../components/Chip/Chip';
import { Icon } from '../../components/Icon/Icon';
import { ImagePlaceholder } from '../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../components/Input/Input';
import { StatusPill } from '../../components/StatusPill/StatusPill';
import type { LinkGroup } from '../screens/homeowner/_linked-docs';
import { MessageQuestions } from '../questions/Questions';
import { useChatLocked } from './allowed';
import { ConvoQuestions } from '../screens/homeowner/_convo-questions';
import {
  addMember,
  asSeenBy,
  canUndoNotSelected,
  chatPlace,
  chatSub,
  chatTitle,
  closeConversation,
  closeReopened,
  convoState,
  convosOf,
  fullTime,
  getChat,
  getConvo,
  messagesOf,
  moveMessage,
  needsAsk,
  newConversation,
  linksOf,
  OWNER,
  PARTIES,
  partyName,
  propertyLabel,
  reopenConversation,
  replyLater,
  responder,
  sendMessage,
  setCurrent,
  setLinks,
  shortName as short,
  sideOf,
  timeLabel,
  undoNotSelected,
  useMessagesChanged,
  type Chat,
  type Conversation,
  type Message,
} from './store';
import { AddPeopleDialog, ChooseConversationDialog, ConvoPill, EditLinksDialog, LinkPaths, memberNames, NEW, NewConversationDialog, ReopenDialog } from './dialogs';
import './messages.css';

/**
 * Review change: Messages, the same for the homeowner (C19), the pro (V15), and a landlord and a tenant (their C19,
 * screens/homeowner/_rental-messages.tsx). The web shows the chats on the left (a
 * search above them) and the open chat on the right; the phone shows the list, then the chat. A chat has its people
 * (Add People), its conversations as filters at the top (All, then each one with its status), the selected
 * conversation's links (shared ones, then yours as a path: property › room › appliance; Edit Links) and what can be done
 * with it (Reopen, Undo Not selected), the messages (each can be moved to another conversation from its ⋯), then the
 * message box with "Writing in" above it. After a quiet gap, Send asks which conversation the message is about first.
 */

export type MessagesViewProps = {
  viewer: string;
  chats: Chat[];
  chatId: string | null;
  /** The conversation picked at the top (null: All) */
  convoId: string | null;
  onOpen: (chatId: string | null, convoId?: string | null) => void;
  /** What your own links can point to */
  groups: LinkGroup[] | ((chat: Chat) => LinkGroup[]);
  fresh: boolean;
  mobile: boolean;
  /** The search box starts with this (a link to every chat about something) */
  startQuery?: string;
  searchHint?: string;
  /** The pro's tools under the message box (Call, Translate, Report) */
  tools?: (chat: Chat, convo: Conversation | undefined) => ReactNode;
  /** Show incoming messages in Spanish where there is a translation */
  spanish?: boolean;
  /** More about a conversation (a change order waiting) */
  convoExtra?: (convo: Conversation) => ReactNode;
  /** A rule shown above the message box (pay only in HouseCue) */
  rule?: ReactNode | ((chat: Chat) => ReactNode);
  /** When there are no chats */
  empty: ReactNode;
  /** Phone: where the message box goes, between the page and the tab bar (MobileShell aboveBottom), so it stays in
   * reach and Ask Agent floats above it */
  composerSlot?: HTMLElement | null;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

export function MessagesView(props: MessagesViewProps) {
  useMessagesChanged();
  const { viewer, chats, chatId, mobile, onOpen, empty, startQuery = '', searchHint = 'Search by name, quote or project' } = props;
  const [query, setQuery] = useState(startQuery);
  // Tenants (or your landlord) and pros, when you have both
  const [who, setWho] = useState<'all' | 'rental' | 'pro'>('all');
  const both = chats.some((c) => c.kind === 'rental') && chats.some((c) => c.kind === 'pro');
  const chat = chats.find((c) => c.id === chatId) ?? (mobile ? undefined : chats[0]);

  if (!chats.length) return <>{empty}</>;

  const q = query.trim().toLowerCase();
  const shown = chats.filter(
    (c) => (!both || who === 'all' || c.kind === who) &&
      (!q || `${chatTitle(c, viewer)} ${chatPlace(c)} ${convosOf(c.id).map((x) => `${x.title} ${x.quote ?? ''} ${x.project ?? ''}`).join(' ')}`.toLowerCase().includes(q)),
  );

  const list = (
    <div className="hc-msgs__list">
      <Input label="Search messages" hideLabel placeholder={searchHint} value={query} onValueChange={setQuery} leadingIcon="search" />
      {both && (
        <ChipGroup aria-label="Show">
          {(['all', 'rental', 'pro'] as const).map((k) => (
            <Chip key={k} size="small" selected={who === k} onClick={() => setWho(k)}>
              {k === 'all' ? 'All' : k === 'pro' ? 'Pros' : sideOf(viewer) === 'tenant' ? 'Landlord' : 'Tenants'}
            </Chip>
          ))}
        </ChipGroup>
      )}
      <ul className="hc-msgs__chats" aria-label="Chats">
        {shown.map((c) => {
          const msgs = messagesOf(c.id, viewer);
          const last = msgs.at(-1);
          const open = convosOf(c.id).filter((x) => convoState(x).active).length;
          const cur = getConvo(c.current);
          return (
            <li key={c.id}>
              <button type="button" className={`hc-msgs__chat${c.id === chat?.id ? ' hc-msgs__chat--on' : ''}`} aria-current={c.id === chat?.id ? 'true' : undefined} onClick={() => onOpen(c.id, null)}>
                <span className="hc-msgs__avatar" aria-hidden>
                  {c.kind === 'team' ? <Icon name="users" size={20} /> : initials(chatTitle(c, viewer))}
                </span>
                <span className="hc-msgs__chat-text">
                  <span className="hc-msgs__chat-top">
                    <span className="hc-medium-semibold hc-msgs__ellipsis">{chatTitle(c, viewer)}</span>
                    {last && <span className="hc-small hc-muted">{timeLabel(last.at)}</span>}
                  </span>
                  {cur && (
                    <span className="hc-small hc-msgs__ellipsis">
                      {cur.title} · {convoState(cur).label}
                    </span>
                  )}
                  <span className="hc-small hc-muted hc-msgs__ellipsis">
                    {last ? `${last.from === viewer ? 'You: ' : last.from === 'system' ? '' : `${short(last.from)}: `}${asSeenBy(last.text, viewer)}` : 'No messages yet'}
                  </span>
                  <span className="hc-small hc-muted">
                    {chatPlace(c) && `${chatPlace(c)} · `}
                    {open} open{!chatPlace(c) && ` · ${convosOf(c.id).length} ${convosOf(c.id).length === 1 ? 'conversation' : 'conversations'}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {!shown.length && <li className="hc-small hc-muted hc-msgs__none">{q ? `No chats match “${query}”.` : 'No chats here yet.'}</li>}
      </ul>
    </div>
  );

  if (mobile) return chat ? <ChatPane {...props} chat={chat} /> : list;
  return (
    <div className="hc-msgs">
      {list}
      {chat && <ChatPane {...props} chat={chat} />}
    </div>
  );
}

/** In place of the message box when a chat can't be written in (a tenant's with a pro, once the landlord turns those off) */
export const LockedNote = ({ text }: { text: string }) => (
  <div className="hc-msgs__closed" role="status">
    <p className="hc-small">{text}</p>
  </div>
);

type Layer = { kind: 'choose'; text?: string } | { kind: 'new'; text?: string } | { kind: 'links' } | { kind: 'reopen' } | { kind: 'add' } | null;

function ChatPane({ viewer, chat, convoId, onOpen, groups: groupsFor, fresh, mobile, tools, spanish, convoExtra, rule, composerSlot }: MessagesViewProps & { chat: Chat }) {
  const side = sideOf(viewer);
  const locked = useChatLocked(chat, viewer);
  const groups = typeof groupsFor === 'function' ? groupsFor(chat) : groupsFor;
  const convos = convosOf(chat.id);
  const picked = convoId ? convos.find((c) => c.id === convoId) : undefined;
  const current = getConvo(chat.current);
  const all = messagesOf(chat.id, viewer);
  const messages = picked ? all.filter((m) => m.convoId === picked.id) : all;
  const [draft, setDraft] = useState('');
  const [layer, setLayer] = useState<Layer>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [note, setNote] = useState<string>();
  const end = useRef<HTMLDivElement>(null);
  const property = convos.find((c) => c.property)?.property;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length, chat.id, convoId, composerSlot]);
  useEffect(() => {
    setDraft('');
    setNote(undefined);
    setMoving(null);
  }, [chat.id]);

  const writeTo = (id: string, text: string) => {
    const c = getConvo(id);
    sendMessage(chat.id, id, viewer, text);
    setDraft('');
    // The other side answers in the prototype (not a customer, to the pro)
    const other = responder(chat, viewer);
    if (other && c && convoState(c).active) replyLater(chat.id, id, other);
  };
  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    // A conversation picked at the top is the one you're writing in
    if (picked && convoState(picked).active) return writeTo(picked.id, text);
    if (needsAsk(chat, viewer)) return setLayer({ kind: 'choose', text });
    writeTo(chat.current!, text);
  };

  const writingIn = picked && convoState(picked).active ? picked : current && convoState(current).active ? current : undefined;
  const readOnly = picked && !convoState(picked).active ? picked : undefined;

  /* ---- the selected conversation: status, shared refs, links, actions ---- */
  const convoBar = picked && (
    <div className="hc-msgs__convo">
      <div className="hc-msgs__convo-top">
        <div className="hc-msgs__convo-status">
          <ConvoPill convo={picked} />
          {convoState(picked).note && <span className="hc-small hc-muted">{convoState(picked).note}</span>}
        </div>
        <div className="hc-msgs__convo-actions">
          <Button variant="secondary" size="small" leadingIcon="link" onClick={() => setLayer({ kind: 'links' })}>
            Edit Links
          </Button>
          {picked.status === 'open' && !locked && (
            <Button variant="secondary" size="small" onClick={() => (closeConversation(picked.id, viewer), setNote('Closed. Reopen it any time.'))}>
              Close Conversation
            </Button>
          )}
          {picked.reopened && (
            <Button variant="secondary" size="small" onClick={() => (closeReopened(picked.id, viewer), setNote('Closed again.'))}>
              Close Again
            </Button>
          )}
        </div>
      </div>
      {/* A tenant never sees a price */}
      {(picked.quote || picked.project || (picked.price && side === 'landlord')) && side !== 'tenant' && (
        <p className="hc-small">
          {[picked.quote && `Quote ${picked.quote}`, picked.project && `Project ${picked.project}`, picked.price && `$${picked.price.toLocaleString()}`].filter(Boolean).join(' · ')}
        </p>
      )}
      {side !== 'pro' ? (
        <LinkPaths links={linksOf(picked, viewer)} property={picked.property} fresh={fresh} />
      ) : (
        <LinkPaths links={[]} property={[propertyLabel(picked.property), ...linksOf(picked, viewer).map((l) => l.label)].filter(Boolean).join(' › ') || undefined} fresh={fresh} />
      )}
      {picked.status === 'not-selected' && picked.reason && (
        <p className="hc-small">
          <span className="hc-small hc-msgs-strong">{side === 'pro' ? 'Their reason: ' : 'Reason you sent: '}</span>“{picked.reason}”
        </p>
      )}
      {convoExtra?.(picked)}
    </div>
  );

  const thread = (
    <ol className="hc-msgs__thread" aria-label={picked ? `Messages · ${picked.title}` : 'Messages'}>
      {messages.map((m, i) => {
        const convo = getConvo(m.convoId);
        const divider = !picked && convo && (i === 0 || messages[i - 1].convoId !== m.convoId);
        return (
          <li key={m.id} className="hc-msgs__item">
            {divider && (
              <button type="button" className="hc-msgs__divider" onClick={() => onOpen(chat.id, convo.id)} aria-label={`Show only ${convo.title}`}>
                <span className="hc-small hc-msgs-strong">{convo.title}</span>
                <ConvoPill convo={convo} />
              </button>
            )}
            <MessageRow
              m={m}
              viewer={viewer}
              spanish={spanish}
              moving={moving === m.id}
              others={convos.filter((c) => c.id !== m.convoId)}
              onMoveOpen={() => setMoving(moving === m.id ? null : m.id)}
              onMove={(to) => {
                moveMessage(m.id, to.id);
                setMoving(null);
                setNote(`Moved to ${to.title}.`);
              }}
            />
          </li>
        );
      })}
      {!messages.length && <li className="hc-small hc-muted">No messages in this conversation yet.</li>}
      <div ref={end} />
    </ol>
  );

  const inactive = locked ? <LockedNote text={locked} /> : readOnly && (
    <div className="hc-msgs__closed" role="status">
      <p className="hc-small">
        {readOnly.status === 'not-selected'
          ? `${side === 'pro' ? 'The customer' : 'You'} ${readOnly.declined ? 'declined this quote' : 'chose another pro'}, so this conversation is read-only.${readOnly.declined && side !== 'pro' ? ' Undo it on the quote.' : ''}`
          : `${convoState(readOnly).note ?? 'This conversation is inactive'}. It’s read-only until it’s reopened.`}
      </p>
      {readOnly.status === 'not-selected'
        ? side !== 'pro' &&
          canUndoNotSelected(readOnly) && (
            <Button variant="secondary" size="small" onClick={() => (undoNotSelected(readOnly.id), setNote('This quote is open again.'))}>
              Undo Not Selected
            </Button>
          )
        : (
            <Button size="small" onClick={() => setLayer({ kind: 'reopen' })}>
              Reopen
            </Button>
          )}
    </div>
  );

  const vendor = chat.members.find((m) => PARTIES[m.id]?.role === 'pro')?.id;
  const composer = !readOnly && !locked && (
    <div className="hc-msgs__compose">
      {viewer === OWNER && chat.kind === 'pro' && writingIn && vendor && <ConvoQuestions key={writingIn.id} convo={writingIn} vendor={vendor} />}
      <button type="button" className="hc-msgs__in" onClick={() => setLayer({ kind: 'choose' })}>
        <span className="hc-small hc-muted">Writing in</span>
        <span className="hc-small hc-msgs-strong">{writingIn ? writingIn.title : 'Choose a conversation'}</span>
        <Icon name="edit" size={16} />
      </button>
      <form className="hc-msgs__form" onSubmit={send}>
        <Input label="Message" hideLabel placeholder="Message" value={draft} onValueChange={setDraft} />
        <Button type="submit" disabled={!draft.trim()}>
          Send
        </Button>
      </form>
    </div>
  );

  const head = (
    <div className="hc-msgs__head">
      <div className="hc-msgs__who">
        {!mobile && <h2 className="hc-h4">{chatTitle(chat, viewer)}</h2>}
        <p className="hc-small hc-muted">{chatSub(chat, viewer)}</p>
        <p className="hc-small">
          <span className="hc-muted">People: </span>
          {memberNames(chat, viewer)}
        </p>
      </div>
      <Button variant="secondary" size="small" leadingIcon="users" onClick={() => setLayer({ kind: 'add' })}>
        Add People
      </Button>
    </div>
  );

  const chips = (
    <ChipGroup scroll className="hc-msgs__filters" aria-label="Conversations">
      <Chip size="small" selected={!picked} onClick={() => onOpen(chat.id, null)}>
        All
      </Chip>
      {convos.map((c) => (
        <Chip key={c.id} size="small" selected={picked?.id === c.id} onClick={() => onOpen(chat.id, c.id)}>
          {c.title}
          <span className={`hc-msgs__dot hc-msgs__dot--${convoState(c).tone}`} aria-label={convoState(c).label} />
        </Chip>
      ))}
      {!locked && (
        <Chip size="small" onClick={() => setLayer({ kind: 'new' })}>
          <Icon name="plus" size={16} /> New
        </Chip>
      )}
    </ChipGroup>
  );

  const dialogs = (
    <>
      {layer?.kind === 'choose' && (
        <ChooseConversationDialog
          chat={chat}
          onCancel={() => setLayer(null)}
          onPick={(id) => {
            if (id === NEW) return setLayer({ kind: 'new', text: layer.text });
            if (layer.text) writeTo(id, layer.text);
            else setCurrent(chat.id, id);
            setLayer(null);
          }}
        />
      )}
      {layer?.kind === 'new' && (
        <NewConversationDialog
          groups={groups}
          fresh={fresh}
          property={property}
          onCancel={() => setLayer(null)}
          onSave={(title, links) => {
            const id = newConversation(chat.id, viewer, title || 'New conversation', links);
            if (layer.text) writeTo(id, layer.text);
            setLayer(null);
            onOpen(chat.id, id);
          }}
        />
      )}
      {layer?.kind === 'links' && picked && (
        <EditLinksDialog
          convo={picked}
          viewer={viewer}
          groups={groups}
          fresh={fresh}
          onCancel={() => setLayer(null)}
          onSave={(title, links) => {
            setLinks(picked.id, viewer, links, title);
            setLayer(null);
            setNote('Saved the links.');
          }}
        />
      )}
      {layer?.kind === 'reopen' && readOnly && (
        <ReopenDialog
          convo={readOnly}
          viewer={viewer}
          onCancel={() => setLayer(null)}
          onSave={(why, text) => {
            const claim = reopenConversation(readOnly.id, why, text, viewer);
            setLayer(null);
            setNote(claim ? `Reopened. Claim ${claim} is open on ${readOnly.project}.` : 'Reopened.');
          }}
        />
      )}
      {layer?.kind === 'add' && (
        <AddPeopleDialog
          chat={chat}
          viewer={viewer}
          current={current}
          onCancel={() => setLayer(null)}
          onSave={(party, history) => {
            addMember(chat.id, party, history, viewer);
            setLayer(null);
            setNote(`Added ${partyName(party)}.`);
          }}
        />
      )}
    </>
  );

  return (
    <section className={`hc-msgs__pane${mobile ? ' hc-msgs__pane--mobile' : ''}`} aria-label={`Chat with ${chatTitle(chat, viewer)}`}>
      {head}
      {chips}
      {convoBar}
      {thread}
      {note && (
        <p className="hc-small hc-msgs__note" role="status">
          {note}
        </p>
      )}
      {typeof rule === 'function' ? rule(chat) : rule}
      {inactive}
      {mobile && composerSlot ? composer && createPortal(<div className="hc-msgs__dock">{composer}</div>, composerSlot) : composer}
      {tools?.(chat, picked ?? current)}
      {dialogs}
    </section>
  );
}

/** Review change: exported for the conversation dock (ConvoDock.tsx), which passes no other conversations (no Move) */
export function MessageRow({ m, viewer, spanish, moving, others, onMoveOpen, onMove }: { m: Message; viewer: string; spanish?: boolean; moving: boolean; others: Conversation[]; onMoveOpen: () => void; onMove: (to: Conversation) => void }) {
  if (m.from === 'system') return <p className="hc-small hc-muted hc-msgs__system">{asSeenBy(m.text, viewer)}</p>;
  const mine = m.from === viewer;
  const text = spanish && m.es && !mine ? m.es : m.text;
  const body = (
    <>
      {text}
      {m.photo && <ImagePlaceholder label={m.photo} height={140} />}
    </>
  );
  // Your Questions: the list itself, with each answer once it's in (and, for the vendor, a way to answer)
  const convo = m.questions && getConvo(m.convoId);
  const vendor = m.questions && getChat(m.chatId)?.members.find((x) => PARTIES[x.id]?.role === 'pro')?.id;
  const move = others.length > 0 && (
    <div className="hc-msgs__move">
      <button type="button" className="hc-msgs__move-btn" aria-label="Move this message to another conversation" aria-expanded={moving} onClick={onMoveOpen}>
        <Icon name="more" size={16} />
      </button>
      {moving && (
        <div className="hc-msgs__menu" role="menu" aria-label="Move to">
          <span className="hc-small hc-muted">Move to</span>
          {others.map((c) => (
            <button key={c.id} type="button" role="menuitem" className="hc-msgs__menu-item hc-small" onClick={() => onMove(c)}>
              {c.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  if (m.from === 'agent')
    return (
      <div className="hc-msgs__row">
        <AgentCard name={sideOf(viewer) === 'pro' ? 'HouseCue agent · only you see this' : 'Your agent · only you see this'}>{body}</AgentCard>
        {move}
      </div>
    );
  return (
    <div className={`hc-msgs__row${mine ? ' hc-msgs__row--mine' : ''}`}>
      {!mine && (
        <span className="hc-msgs__avatar hc-msgs__avatar--small" aria-hidden>
          {initials(partyName(m.from))}
        </span>
      )}
      <div className="hc-msgs__msg">
        <span className="hc-small hc-muted" title={fullTime(m.at)}>
          {m.byAgent ? (mine ? 'Your agent, for you' : `${partyName(m.from)}’s agent`) : mine ? 'You' : partyName(m.from)} · {timeLabel(m.at)}
          {m.call && ' · call'}
        </span>
        <div className={`hc-msgs__bubble${mine ? ' hc-msgs__bubble--mine' : ''}`}>{body}</div>
        {m.questions && convo?.quote && vendor && <MessageQuestions quote={convo.quote} ids={m.questions} vendor={vendor} viewer={viewer} active={convoState(convo).active} />}
      </div>
      {move}
    </div>
  );
}

/** For a page that opens one conversation from elsewhere: its status line */
export function ConvoSummary({ convo }: { convo: Conversation }) {
  const st = convoState(convo);
  return (
    <span className="hc-msgs-summary">
      <StatusPill label={st.label} tone={st.tone} />
      {st.note && <span className="hc-small hc-muted">{st.note}</span>}
    </span>
  );
}
