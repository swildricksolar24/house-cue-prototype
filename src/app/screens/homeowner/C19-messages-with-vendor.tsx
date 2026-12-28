import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExplainedTitle } from '../../shells/Explainer';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { useFlow } from '../../prototype/flow';
import { getActiveUser } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { homeownerPaths } from '../../shells/navPaths';
import { markSeen } from '../../shells/navNews';
import { MessagesView } from '../../messages/MessagesView';
import { chatsFor, chatTitle, convosOf, getChat, OWNER, useMessagesChanged } from '../../messages/store';
import { PropertyScopeBar, usePropertyScope } from './_property-scope';
import { usePropertyMenu } from './_property-menu';
import { linkGroups, type LinkGroup } from './_linked-docs';
import { RentalMessages } from './_rental-messages';
import { useTasks } from './_tasks';
import { homeItemsFor } from './_items';
import type { ScreenProps } from '../registry';
import './C19-messages-with-vendor.css';

/*
 * C19 Messages with vendor — Figma batch B4 (33:346). J1 Job in progress step 3 (mobile 217:31111, web 217:31819) and
 * Emergency step 3 (218:16170 / 218:16609, same frame). No state frames drawn.
 *
 * Review change: Messages for everything, not one thread with Zephyrline (messages/MessagesView.tsx, store.ts): one
 * chat per pro, each quote a conversation in it with its links and status (Quoted, Hired, Not selected, Under warranty,
 * Inactive). ?chat= opens a chat and ?c= one of its conversations (a link from an appliance's Conversations, a pro's
 * card). Your own links can point to the property's rooms, appliances, projects and tasks. Figma's job-in-progress
 * messages and the change order now live in the AC conversation with Zephyrline, once you've hired them.
 */

/** The landlord's and the tenant's Messages are the same view with their own chats (_rental-messages.tsx) */
export default function Messages(_: ScreenProps) {
  const user = getActiveUser();
  return user === 'landlord' || user === 'tenant' ? <RentalMessages key={user} role={user} /> : <OwnerMessages />;
}

function OwnerMessages() {
  useMessagesChanged();
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  // Review change: the new homeowner (New homeowner on the shortcuts panel) has no messages yet
  const fresh = useNewUser() === 'homeowner';
  const [params, setParams] = useSearchParams();
  // Phone: the message box sits above the tab bar (MessagesView composerSlot)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  // Review change: one property's messages (?home=, from its page)
  const scope = usePropertyScope();
  const propertyMenu = usePropertyMenu({ active: 'messages' });
  const scopeBar = <PropertyScopeBar what="Messages" allTo={homeownerPaths.messages} />;
  useEffect(() => {
    markSeen('messages');
  }, []);

  const { tasks } = useTasks();
  const items = homeItemsFor(fresh);
  const groups: LinkGroup[] = [
    ...linkGroups(fresh),
    {
      group: 'Tasks',
      options: tasks.map((t) => ({ kind: 'task', id: t.id, label: t.title, sub: t.system || undefined, itemId: items.find((i) => i.name === t.system)?.id })),
    },
  ];

  const chats = fresh ? [] : chatsFor(OWNER).filter((c) => !scope.home || convosOf(c.id).some((x) => x.property === scope.home!.id));
  const chatId = params.get('chat');
  const open = (chat: string | null, convo?: string | null) => {
    const next = new URLSearchParams(params);
    if (chat) next.set('chat', chat);
    else next.delete('chat');
    if (convo) next.set('c', convo);
    else next.delete('c');
    setParams(next, { replace: !mobile });
  };
  const chat = getChat(chatId);

  const empty = (
    <StateBlock
      title={scope.home ? 'No messages for this property yet' : 'No messages yet'}
      body="When you ask pros for quotes, each pro gets a chat with you, and each quote is a conversation in it."
    />
  );
  const view = (
    <MessagesView
      viewer={OWNER}
      chats={chats}
      chatId={chatId}
      convoId={params.get('c')}
      onOpen={open}
      groups={groups}
      fresh={fresh}
      mobile={mobile}
      empty={empty}
      composerSlot={slot}
      // Not in the chat with someone renting a home from you
      rule={(c) => (c.kind === 'rental' ? null : <p className="hc-small hc-muted">Pay only in HouseCue: your hold, warranty and dispute help cover payments made in the app.</p>)}
      convoExtra={(c) =>
        c.id === 'zephyrline-ac' && c.status === 'hired' ? (
          <DetailRow label="Change order" value="+$185 · waiting for you" actionLabel="Review" onAction={() => flow.go('C18')} />
        ) : null
      }
    />
  );

  if (mobile) {
    return (
      <MobileShell
        header={chat && chatId ? { title: chatTitle(chat, OWNER), onBack: () => open(null), backInPage: true } : { title: 'Messages' }}
        tab="jobs"
        aboveBottom={chatId ? <div ref={setSlot} /> : undefined}
      >
        {!chatId && scopeBar}
        {view}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={scope.home ? 'house' : 'messages'} section={scope.home ? propertyMenu.menu : undefined}>
      <div className="hc-web">
        <ExplainedTitle k="messages">
          <h1 className="hc-h2">Messages</h1>
        </ExplainedTitle>
        {scopeBar}
        {view}
      </div>
      {scope.home && propertyMenu.panel}
    </WebShell>
  );
}
