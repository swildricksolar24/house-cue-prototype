import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSideNavCollapsed } from '../../components/WebSideNav/WebSideNav';
import { Button } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { Input } from '../../components/Input/Input';
import { screenPath } from '../prototype/journeys';
import { chatKeyFor, forget, loadMemory, loadThreads, openChat, openChatKey, send, useAgentChatsChanged } from '../prototype/agentChats';
import { AgentFab } from './AgentFab';
import './AskAgent.css';

/**
 * Review change: Ask Agent, in the same place on every signed-in page: on the web the side menu, under the search
 * (AskAgentMenuItem; the agent icon alone when the menu is folded; was a floating button at the bottom right), on the
 * phone a floating agent icon at the bottom right of every signed-in page, above its tab bar or bottom buttons
 * (AskAgentFab; MobileShell; not on the Agent page, sign-up or onboarding). It opens this page's own
 * chat with the agent in a panel at the side (a sheet on the phone), with its history; what's said in any chat is
 * remembered in all of them (prototype/agentChats.ts). The panel stays open as you move between pages, on the chat it
 * has; All Chats lists every page's chat to go back to.
 */

/** The page's name for its chat: its title (the h1, or the phone's app bar), and the side menu item or tab picked in it */
function readPageTitle(scope: Element | null) {
  const root = scope ?? document;
  const h1 = root.querySelector('main h1, .hc-app-bar__title, h1')?.textContent?.trim() || 'This page';
  const pick =
    document.querySelector('.hc-section-nav [aria-current="page"]')?.getAttribute('data-tip') ||
    root.querySelector('.hc-c79-tab.is-selected')?.firstChild?.textContent?.trim() ||
    '';
  return pick && pick !== h1 ? `${h1} · ${pick}` : h1;
}

/** Opens the chat of the page on screen (`frame`: the phone's frame, to read its title) */
function useStartChat() {
  const { pathname, search } = useLocation();
  const here = chatKeyFor(pathname, search);
  return { here, start: (frame: Element | null = null) => openChat(here, { title: readPageTitle(frame), path: `${pathname}${search}` }) };
}

/** Review change: Ask Agent in the web side menu, under the search: a box like the search's; the icon alone when folded */
export function AskAgentMenuItem() {
  useAgentChatsChanged();
  const collapsed = useSideNavCollapsed();
  const { here, start } = useStartChat();
  const open = openChatKey();
  const onHere = open === here;
  const toggle = () => (onHere ? openChat(null) : start());
  const label = 'Ask Agent about this page';
  return collapsed ? (
    <button type="button" className="hc-side-nav__item hc-ask-agent__item" aria-pressed={!!open} aria-label={label} onClick={toggle}>
      <Icon name="agent" size={24} />
      <span className="hc-side-nav__label">Ask Agent</span>
    </button>
  ) : (
    <button type="button" className="hc-ask-agent__box hc-focus-ring" aria-pressed={!!open} title={label} onClick={toggle}>
      <Icon name="agent" size={20} />
      <span>Ask Agent</span>
    </button>
  );
}

/**
 * Review change: Ask Agent as a floating agent icon at the bottom right (hidden while its chat is open): the phone's, and
 * on the web (`fixed`) a second way in beside the side menu's, to see which one people use
 */
export function AskAgentFab({ fixed = false }: { fixed?: boolean }) {
  useAgentChatsChanged();
  const anchor = useRef<HTMLDivElement>(null);
  const { start } = useStartChat();
  if (openChatKey()) return null;
  return (
    <div ref={anchor} className={fixed ? 'hc-ask-agent__anchor hc-ask-agent__anchor--fixed' : 'hc-ask-agent__anchor'}>
      <AgentFab className="hc-ask-agent__fab" onClick={() => start(anchor.current?.closest('.hc-mobile-shell') ?? null)} aria-label="Ask Agent about this page" />
    </div>
  );
}

/** The chat panel: at the side on the web (opened from the side menu), a sheet over the phone's frame */
export function AskAgent({ mobile = false }: { mobile?: boolean }) {
  useAgentChatsChanged();
  const anchor = useRef<HTMLDivElement>(null);
  const { here, start } = useStartChat();
  const open = openChatKey();
  if (!open) return null;
  return (
    <div ref={anchor} className="hc-ask-agent">
      <ChatPanel chatKey={open} here={here} onAskHere={() => start(anchor.current?.closest('.hc-mobile-shell') ?? null)} mobile={mobile} />
    </div>
  );
}

function ChatPanel({ chatKey, here, onAskHere, mobile }: { chatKey: string; here: string; onAskHere: () => void; mobile: boolean }) {
  const navigate = useNavigate();
  const threads = loadThreads();
  const thread = threads[chatKey];
  const memory = loadMemory();
  const [view, setView] = useState<'chat' | 'all'>('chat');
  const [showMemory, setShowMemory] = useState(false);
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const count = thread?.messages.length ?? 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [count, chatKey]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') openChat(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  if (!thread) return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(chatKey, draft);
    setDraft('');
  };
  const list = Object.values(threads).sort((a, b) => b.updated - a.updated);
  return (
    <aside className={mobile ? 'hc-ask-panel hc-ask-panel--mobile' : 'hc-ask-panel'} role="dialog" aria-label={`Agent chat about ${thread.title}`}>
      <header className="hc-ask-panel__head">
        <span className="hc-ask-panel__avatar" aria-hidden>
          <Icon name="agent" size={20} />
        </span>
        <div className="hc-ask-panel__who">
          <h2 className="hc-body-bold">{view === 'all' ? 'All Chats' : 'Agent'}</h2>
          {view === 'chat' && <p className="hc-small hc-muted">About {thread.title}</p>}
        </div>
        <Button
          variant="tertiary"
          size="small"
          icon="chat"
          aria-label={view === 'all' ? 'Back to this chat' : 'All chats'}
          title={view === 'all' ? 'Back to this chat' : 'All chats'}
          aria-pressed={view === 'all'}
          onClick={() => setView((v) => (v === 'all' ? 'chat' : 'all'))}
        />
        <Button variant="tertiary" size="small" icon="close" aria-label="Close chat" title="Close" onClick={() => openChat(null)} />
      </header>

      {view === 'all' ? (
        <ul className="hc-ask-panel__chats">
          {list.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                className={['hc-ask-panel__chat hc-focus-ring', t.key === chatKey && 'is-current'].filter(Boolean).join(' ')}
                onClick={() => {
                  openChat(t.key);
                  setView('chat');
                  if (t.key !== here) navigate(t.path);
                }}
              >
                <span className="hc-medium-semibold">{t.title}</span>
                <span className="hc-small hc-muted">{t.messages.length ? t.messages[t.messages.length - 1].text : 'No messages yet'}</span>
              </button>
            </li>
          ))}
          <li className="hc-small hc-muted hc-ask-panel__note">Each page has its own chat. What you tell the agent in one, it remembers in all of them.</li>
        </ul>
      ) : (
        <>
          {/* What the agent remembers, shared by every chat */}
          <div className="hc-ask-panel__memory">
            <button type="button" className="hc-ask-panel__memory-toggle hc-small hc-focus-ring" aria-expanded={showMemory} onClick={() => setShowMemory((v) => !v)} disabled={!memory.length}>
              <Icon name="lightbulb" size={16} />
              {memory.length ? `Remembers ${memory.length} ${memory.length === 1 ? 'thing' : 'things'} from your chats` : 'What you tell me here, I’ll remember in your other chats'}
            </button>
            {showMemory && memory.length > 0 && (
              <ul className="hc-ask-panel__memory-list">
                {memory.map((m) => (
                  <li key={m.id} className="hc-small">
                    <span>
                      “{m.text}” <span className="hc-muted">· {m.where}</span>
                    </span>
                    <Button variant="tertiary" size="small" icon="close-small" aria-label={`Forget “${m.text}”`} title="Forget" onClick={() => forget(m.id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="hc-ask-panel__messages" aria-live="polite">
            {thread.messages.length === 0 && <p className="hc-ask-msg hc-ask-msg--agent hc-small">Hi! Ask me anything about {thread.title}.</p>}
            {thread.messages.map((m, i) => (
              <p key={i} className={`hc-ask-msg hc-ask-msg--${m.from} hc-small`}>
                {m.text}
              </p>
            ))}
            <div ref={end} />
          </div>
          {chatKey !== here && (
            <button type="button" className="hc-ask-panel__here hc-small hc-focus-ring" onClick={onAskHere}>
              This chat is about {thread.title}. Ask about this page instead
            </button>
          )}
          <form className="hc-ask-panel__compose" onSubmit={submit}>
            <Input label="Message the agent" hideLabel placeholder="Ask about this page" value={draft} onValueChange={setDraft} autoFocus />
            <Button type="submit" disabled={!draft.trim()}>
              Send
            </Button>
          </form>
          <button type="button" className="hc-ask-panel__full hc-small hc-focus-ring" onClick={() => navigate(screenPath('C09'))}>
            Open the Agent page
          </button>
        </>
      )}
    </aside>
  );
}
