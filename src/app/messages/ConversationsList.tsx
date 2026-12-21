import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { screenPath } from '../prototype/journeys';
import { ReopenDialog } from './dialogs';
import { ConvoSummary } from './MessagesView';
import { chatTitle, convoState, getChat, lastMessage, messagesOf, OWNER, reopenConversation, timeLabel, useMessagesChanged, type Conversation } from './store';
import './messages.css';

/**
 * Review change: the conversations linked to an appliance (its Conversations tab, C23) or a room (and its appliances,
 * C64): which pro, the quote and project, where it stands, and the last message. Open goes to it in Messages; an
 * inactive one can be reopened here (a question, a warranty claim or a service issue). Not a screen.
 */
export function ConversationsList({ convos, empty }: { convos: Conversation[]; empty: string }) {
  useMessagesChanged();
  const navigate = useNavigate();
  const [reopening, setReopening] = useState<Conversation | null>(null);
  const openIn = (c: Conversation) => navigate(`${screenPath('C19')}?chat=${c.chatId}&c=${c.id}`);
  const sorted = [...convos].sort((a, b) => (lastMessage(b.chatId, OWNER)?.at ?? 0) - (lastMessage(a.chatId, OWNER)?.at ?? 0));
  if (!convos.length) return <p className="hc-medium hc-muted">{empty}</p>;
  return (
    <>
      <ul className="hc-convos" aria-label="Conversations">
        {sorted.map((c) => {
          const chat = getChat(c.chatId);
          const last = lastMessageOf(c);
          return (
            <li key={c.id} className="hc-convos__row">
              <div className="hc-convos__text">
                <span className="hc-medium-semibold">{c.title}</span>
                <span className="hc-small">
                  {[chat && chatTitle(chat, OWNER), c.quote && `Quote ${c.quote}`, c.project && `Project ${c.project}`].filter(Boolean).join(' · ')}
                </span>
                <ConvoSummary convo={c} />
                {last && (
                  <span className="hc-small hc-muted hc-msgs__ellipsis">
                    {timeLabel(last.at)} · {last.text}
                  </span>
                )}
              </div>
              <div className="hc-convos__actions">
                {!convoState(c).active && c.status !== 'not-selected' && (
                  <Button variant="secondary" size="small" onClick={() => setReopening(c)}>
                    Reopen
                  </Button>
                )}
                <Button variant="secondary" size="small" onClick={() => openIn(c)}>
                  Open
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {reopening && (
        <ReopenDialog
          convo={reopening}
          side="customer"
          onCancel={() => setReopening(null)}
          onSave={(why, note) => {
            reopenConversation(reopening.id, why, note, OWNER);
            setReopening(null);
            openIn(reopening);
          }}
        />
      )}
    </>
  );
}

/** The last message in a conversation (not the lines about the chat itself) */
const lastMessageOf = (c: Conversation) => messagesOf(c.chatId, OWNER).filter((m) => m.convoId === c.id && m.from !== 'system').at(-1);
