import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { ImagePlaceholder } from '../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../components/Input/Input';
import { Select } from '../../components/Select/Select';
import { getActiveUser, screenPath } from '../prototype/journeys';
import { useNewUser } from '../prototype/newUser';
import { closeConvoDock, openConvoDock, openDock, useConvoDockChanged, type DockState } from './dockStore';
import { ConvoPill, LinkPaths, ReopenDialog } from './dialogs';
import { LockedNote, MessageRow } from './MessagesView';
import { useChatLocked } from './allowed';
import { ConvoQuestions } from '../screens/homeowner/_convo-questions';
import {
  canUndoNotSelected,
  chatTitle,
  convosOf,
  convoState,
  fullTime,
  getChat,
  getConvo,
  messagesOf,
  linksOf,
  OWNER,
  PARTIES,
  partyName,
  propertyLabel,
  reopenConversation,
  replyLater,
  responder,
  sendMessage,
  sideOf,
  timeLabel,
  undoNotSelected,
  useMessagesChanged,
  type Message,
} from './store';
import './messages.css';

/**
 * Review change: one conversation in a panel docked at the bottom right of the page you're on, above the agent icon
 * (a sheet over the frame on the phone), so opening or reopening a conversation doesn't leave the page (dockStore.ts).
 * The head has the pro (or customer), the conversation (a drop-down when the chat has more than one), Search, Files and
 * Links, and close; under it the conversation's status and quote. Search narrows the messages to those that match.
 * Files and Links shows what the conversation is linked to and the photos and web links shared in it. An inactive one
 * is read-only with Reopen (or Undo Not Selected). All Messages, at the bottom, opens it in Messages with every chat.
 */
export function ConvoDock({ mobile = false }: { mobile?: boolean }) {
  useConvoDockChanged();
  useMessagesChanged();
  const { pathname } = useLocation();
  const state = openDock();
  // Not over Messages itself, which shows every chat
  const onMessages = !!state && allMessagesPath(state) === pathname;
  // Yours as a homeowner isn't there on the pro's, a landlord's or a tenant's pages, or the other way round
  const theirs = !!state && state.user !== getActiveUser();
  if (onMessages || !state || theirs || !getChat(state.chatId) || !getConvo(state.convoId)) return null;
  return <DockPanel key={state.convoId} state={state} mobile={mobile} />;
}

const allMessagesPath = (s: DockState) => screenPath(s.user === 'pro' ? 'V15' : 'C19', s.user);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

const URL_RE = /https?:\/\/[^\s)]+|www\.[^\s)]+/gi;

function DockPanel({ state, mobile }: { state: DockState; mobile: boolean }) {
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const { viewer } = state;
  const side = sideOf(viewer);
  const chat = getChat(state.chatId)!;
  const convo = getConvo(state.convoId)!;
  const convos = convosOf(chat.id);
  const st = convoState(convo);
  const locked = useChatLocked(chat, viewer);
  const [view, setView] = useState<'chat' | 'files'>('chat');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [reopening, setReopening] = useState(false);
  const [note, setNote] = useState<string>();
  const end = useRef<HTMLDivElement>(null);

  const vendor = chat.members.find((m) => PARTIES[m.id]?.role === 'pro')?.id;
  const messages = messagesOf(chat.id, viewer).filter((m) => m.convoId === convo.id);
  const q = query.trim().toLowerCase();
  const shown = q ? messages.filter((m) => m.from !== 'system' && `${m.text} ${m.photo ?? ''} ${partyName(m.from)}`.toLowerCase().includes(q)) : messages;

  useEffect(() => {
    if (!q) end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, q, view]);
  // Esc closes the dock (not while the Reopen pop-up is open over it)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !reopening) closeConvoDock();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [reopening]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    sendMessage(chat.id, convo.id, viewer, text);
    setDraft('');
    // The other side answers in the prototype (not a customer, to the pro)
    const other = responder(chat, viewer);
    if (other && st.active) replyLater(chat.id, convo.id, other);
  };
  const allMessages = () => {
    closeConvoDock();
    navigate(`${allMessagesPath(state)}?chat=${chat.id}&c=${convo.id}`);
  };

  // What's been shared: photos, and web addresses in the messages' text
  const photos = messages.filter((m): m is Message & { photo: string } => !!m.photo);
  // The quote the conversation is about, as the pro sent it
  const quoteDoc = convo.quote ? `Quote ${convo.quote}.pdf` : undefined;
  const fileCount = photos.length + (quoteDoc ? 1 : 0);
  const webLinks = messages.flatMap((m) => (m.text.match(URL_RE) ?? []).map((url) => ({ url, m })));
  const who = (m: Message) => (m.from === viewer ? 'You' : partyName(m.from));

  const files = (
    <div className="hc-dock__files">
      <section className="hc-dock__group" aria-labelledby="hc-dock-linked">
        <h3 id="hc-dock-linked" className="hc-small-semibold">
          Linked to
        </h3>
        {side !== 'pro' ? (
          <LinkPaths links={linksOf(convo, viewer)} property={convo.property} fresh={fresh} />
        ) : (
          <LinkPaths links={[]} property={[propertyLabel(convo.property), ...linksOf(convo, viewer).map((l) => l.label)].filter(Boolean).join(' › ') || undefined} fresh={fresh} />
        )}
        {(convo.quote || convo.project) && (
          <p className="hc-small">{[convo.quote && `Quote ${convo.quote}`, convo.project && `Project ${convo.project}`, convo.price && `$${convo.price.toLocaleString()}`].filter(Boolean).join(' · ')}</p>
        )}
      </section>
      <section className="hc-dock__group" aria-labelledby="hc-dock-photos">
        <h3 id="hc-dock-photos" className="hc-small-semibold">
          Photos and Files <span className="hc-muted">{fileCount || ''}</span>
        </h3>
        {fileCount ? (
          <ul className="hc-dock__shared">
            {quoteDoc && (
              <li>
                <span className="hc-dock__file" aria-hidden>
                  <Icon name="document" size={20} />
                </span>
                <span className="hc-small">
                  <span className="hc-msgs-strong">{quoteDoc}</span>
                  <span className="hc-muted">
                    {' '}
                    · {side === 'pro' ? 'You' : chatTitle(chat, viewer)}
                    {convo.price ? ` · $${convo.price.toLocaleString()}` : ''}
                  </span>
                </span>
              </li>
            )}
            {photos.map((m) => (
              <li key={m.id}>
                <ImagePlaceholder label={m.photo} height={64} className="hc-dock__thumb" />
                <span className="hc-small">
                  <span className="hc-msgs-strong">{m.photo}</span>
                  <span className="hc-muted" title={fullTime(m.at)}>
                    {' '}
                    · {who(m)} · {timeLabel(m.at)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hc-small hc-muted">No photos or files shared in this conversation yet.</p>
        )}
      </section>
      <section className="hc-dock__group" aria-labelledby="hc-dock-links">
        <h3 id="hc-dock-links" className="hc-small-semibold">
          Web Links <span className="hc-muted">{webLinks.length || ''}</span>
        </h3>
        {webLinks.length ? (
          <ul className="hc-dock__shared">
            {webLinks.map(({ url, m }, i) => (
              <li key={`${m.id}-${i}`}>
                <Icon name="link" size={20} />
                <span className="hc-small">
                  <a href={url.startsWith('http') ? url : `https://${url}`} target="_blank" rel="noreferrer">
                    {url}
                  </a>
                  <span className="hc-muted"> · {who(m)} · {timeLabel(m.at)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hc-small hc-muted">No web links shared in this conversation yet.</p>
        )}
      </section>
    </div>
  );

  const thread = (
    <ol className="hc-msgs__thread hc-dock__thread" aria-label={`Messages · ${convo.title}`} aria-live="polite">
      {shown.map((m) => (
        <li key={m.id} className="hc-msgs__item">
          <MessageRow m={m} viewer={viewer} moving={false} others={[]} onMoveOpen={() => {}} onMove={() => {}} />
        </li>
      ))}
      {!shown.length && <li className="hc-small hc-muted">{q ? `No messages match “${query.trim()}”.` : 'No messages in this conversation yet.'}</li>}
      <div ref={end} />
    </ol>
  );

  const readOnly = !st.active && (
    <div className="hc-msgs__closed hc-dock__closed" role="status">
      <p className="hc-small">
        {convo.status === 'not-selected'
          ? `${side === 'pro' ? 'The customer' : 'You'} ${convo.declined ? 'declined this quote' : 'chose another pro'}, so this conversation is read-only.${convo.declined && side !== 'pro' ? ' Undo it on the quote.' : ''}`
          : `${st.note ?? 'This conversation is inactive'}. It’s read-only until it’s reopened.`}
      </p>
      {convo.status === 'not-selected' ? (
        side !== 'pro' &&
        canUndoNotSelected(convo) && (
          <Button variant="secondary" size="small" onClick={() => (undoNotSelected(convo.id), setNote('This quote is open again.'))}>
            Undo Not Selected
          </Button>
        )
      ) : (
        <Button size="small" onClick={() => setReopening(true)}>
          Reopen
        </Button>
      )}
    </div>
  );

  return (
    <aside className={mobile ? 'hc-dock hc-dock--mobile' : 'hc-dock'} role="dialog" aria-label={`Conversation with ${chatTitle(chat, viewer)}: ${convo.title}`}>
      <header className="hc-dock__head">
        <span className="hc-msgs__avatar hc-msgs__avatar--small" aria-hidden>
          {chat.kind === 'team' ? <Icon name="users" size={16} /> : initials(chatTitle(chat, viewer))}
        </span>
        <div className="hc-dock__who">
          <h2 className="hc-medium-semibold">{chatTitle(chat, viewer)}</h2>
          <p className="hc-small hc-muted">{view === 'files' ? 'Files and links' : convo.title}</p>
        </div>
        <Button
          variant="tertiary"
          size="small"
          icon="search"
          aria-label={searching ? 'Close search' : 'Search this conversation'}
          title="Search"
          aria-pressed={searching}
          onClick={() => {
            setSearching((v) => !v);
            setQuery('');
            setView('chat');
          }}
        />
        <Button
          variant="tertiary"
          size="small"
          icon="link"
          aria-label={view === 'files' ? 'Back to the messages' : 'Files and links'}
          title={view === 'files' ? 'Back to the messages' : 'Files and links'}
          aria-pressed={view === 'files'}
          onClick={() => setView((v) => (v === 'files' ? 'chat' : 'files'))}
        />
        <Button variant="tertiary" size="small" icon="close" aria-label="Close conversation" title="Close" onClick={closeConvoDock} />
      </header>

      <div className="hc-dock__convo">
        {convos.length > 1 ? (
          <Select
            label="Conversation"
            hideLabel
            value={convo.id}
            options={convos.map((c) => ({ value: c.id, label: c.title }))}
            onValueChange={(id) => openConvoDock(chat.id, id, side === 'pro' ? 'pro' : 'customer')}
          />
        ) : (
          <span className="hc-small hc-msgs-strong hc-dock__title">{convo.title}</span>
        )}
        <ConvoPill convo={convo} />
      </div>

      {searching && view === 'chat' && (
        <div className="hc-dock__search">
          <Input label="Search this conversation" hideLabel placeholder="Search messages" value={query} onValueChange={setQuery} leadingIcon="search" autoFocus />
          {q && (
            <span className="hc-small hc-muted" role="status">
              {shown.length} of {messages.filter((m) => m.from !== 'system').length}
            </span>
          )}
        </div>
      )}

      {view === 'files' ? files : thread}

      {note && (
        <p className="hc-small hc-msgs__note hc-dock__note" role="status">
          {note}
        </p>
      )}
      {view === 'chat' && viewer === OWNER && chat.kind === 'pro' && !readOnly && vendor && <ConvoQuestions key={convo.id} convo={convo} vendor={vendor} />}
      {view === 'chat' &&
        (locked ? <LockedNote text={locked} /> : readOnly || (
          <form className="hc-dock__compose" onSubmit={send}>
            <Input label="Message" hideLabel placeholder={`Message ${chatTitle(chat, viewer)}`} value={draft} onValueChange={setDraft} />
            <Button type="submit" disabled={!draft.trim()}>
              Send
            </Button>
          </form>
        ))}
      <button type="button" className="hc-dock__all hc-small hc-focus-ring" onClick={allMessages}>
        All Messages
      </button>

      {reopening && (
        <ReopenDialog
          convo={convo}
          viewer={viewer}
          onCancel={() => setReopening(false)}
          onSave={(why, text) => {
            const claim = reopenConversation(convo.id, why, text, viewer);
            setReopening(false);
            setNote(claim ? `Reopened. Claim ${claim} is open on ${convo.project}.` : 'Reopened.');
          }}
        />
      )}
    </aside>
  );
}
