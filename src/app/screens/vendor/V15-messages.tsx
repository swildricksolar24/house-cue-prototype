import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MessagesView } from '../../messages/MessagesView';
import { chatsFor, chatTitle, getChat, PRO, sendMessage, useMessagesChanged, type Chat, type Conversation } from '../../messages/store';
import type { LinkGroup } from '../homeowner/_linked-docs';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProNotLivePage, useProFrom } from './_pro-signup';
import { PRO_JOBS, proJobPath, type ProJobId } from './V12-job-detail';
import './V15-messages.css';

/**
 * V15 Messages — Figma B7 section 50:3377: masters mobile 211:24535 / web 211:24536; Empty, Loading and Error frames.
 * Under Jobs: breadcrumb "Jobs / Messages" (Jobs → V11); the phone's back goes to the thread's job (V12). Web: one
 * thread per job (Job / With / Last), the selected thread (Pat L. · household member, you, the HouseCue agent), the
 * off-platform payment rule, the composer ("Write a message · photos · voice note"), Call and Translate. Phone: the
 * thread with Pat L. (Water heater repair · Thu, Nov 20), the rule, Message.
 * ?job= picks the thread (water-heater default; sink adds the rental thread with the payer, from V12's rental Message).
 * States: ?state=empty, loading, error (as drawn), ?state=closed (the warranty period has ended: the thread is read-only
 * and points to Warranty callbacks, V20).
 * Review changes: Send adds your message; Call logs a call in the thread; Translate shows the incoming messages in
 * Spanish (Show original undoes it); selecting a row opens its thread (the other two threads' messages are invented); a
 * Report link (→ V52) for abusive messages; an Open job link to the thread's job (V12).
 */
/*
 * Review change: the pro's Messages are the same as the homeowner's (messages/MessagesView.tsx, store.ts): one chat per
 * customer (and the team's chat), each quote a conversation with its status: Quoted, Hired, Not selected (with the
 * customer's reason), Under warranty, Inactive (Reopen: a question or a follow-up on that job). The pro's own links
 * point to their jobs; the customer sees only the quote, project and property. Add People adds the team (Dee, Luis)
 * with the history they get. ?job= opens that job's chat (water-heater: Pat L.; sink: Corinne V.); ?state=closed opens
 * an inactive conversation (Marty's faucet repair, 2024).
 */
const JOB_CHAT: Record<ProJobId, { chat: string; convo: string }> = {
  'water-heater': { chat: 'pat', convo: 'pat-wh' },
  sink: { chat: 'corinne', convo: 'corinne-sink' },
};

// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of the demo pro’s message threads with homeowners
export default function MessagesScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Messages" subtitle="Not live yet" emptyTitle="No messages yet" body="Once you go live, your messages with homeowners about their jobs show up here." />
  ) : (
    <Messages {...props} />
  );
}

function Messages(_: ScreenProps) {
  useMessagesChanged();
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const keep = from ? `?from=${from}` : '';
  const report = `${screenPath('V52', 'pro')}${keep}`;
  const warranty = `${screenPath('V20', 'pro')}${keep}`;
  const [spanish, setSpanish] = useState(false);
  // Phone: the message box sits above the tab bar (MessagesView composerSlot)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);

  const job = params.get('job') as ProJobId | null;
  const start = state === 'closed' ? { chat: 'copperwick', convo: 'cw-faucet' } : job && JOB_CHAT[job] ? JOB_CHAT[job] : null;
  const chatId = params.get('chat') ?? start?.chat ?? (mobile ? null : 'pat');
  const convoId = params.has('chat') ? params.get('c') : (start?.convo ?? null);
  const open = (chat: string | null, convo?: string | null) => {
    const next = new URLSearchParams(params);
    next.delete('job');
    if (chat) next.set('chat', chat);
    else next.delete('chat');
    if (convo) next.set('c', convo);
    else next.delete('c');
    setParams(next, { replace: !mobile });
  };
  const chat = getChat(chatId);
  const groups: LinkGroup[] = [
    { group: 'Your Jobs', options: (Object.keys(PRO_JOBS) as ProJobId[]).map((id) => ({ kind: 'job', id, label: PRO_JOBS[id].title, sub: PRO_JOBS[id].address })) },
  ];
  const jobOf = (convo?: Conversation) => convo?.links.pro.find((l) => l.kind === 'job' && l.id in PRO_JOBS)?.id as ProJobId | undefined;

  const rule = (
    <Banner tone="warning" title="Off-platform payment flagged">
      {mobile
        ? 'Paying outside HouseCue forfeits protection and brings a warning, then removal, plus a conversion fee.'
        : 'Paying outside HouseCue forfeits protection and brings a warning, then removal on repeat, plus a conversion fee at your plan rate.'}
    </Banner>
  );
  const tools = (c: Chat, convo: Conversation | undefined) => {
    const jobId = jobOf(convo);
    return (
      <div className="hc-v15-tools">
        <div className="hc-pro-buttons">
          <Button
            variant="secondary"
            disabled={!convo}
            onClick={() => convo && sendMessage(c.id, convo.id, PRO, `Call with ${chatTitle(c, PRO)} · logged to this ${jobId ? 'job' : 'conversation'}`, { call: true })}
          >
            Call
          </Button>
          <Button variant="secondary" aria-pressed={spanish} onClick={() => setSpanish((s) => !s)}>
            {spanish ? 'Show original' : 'Translate'}
          </Button>
        </div>
        <span className="hc-v15-links">
          {jobId && (
            <Link className="hc-v15-link hc-focus-ring hc-small" to={proJobPath('V12', from, jobId)}>
              Open job
            </Link>
          )}
          {convo?.reopened?.why === 'warranty' && (
            <Link className="hc-v15-link hc-focus-ring hc-small" to={warranty}>
              Warranty callbacks
            </Link>
          )}
          <Link className="hc-v15-link hc-focus-ring hc-small" to={report}>
            Report
          </Link>
        </span>
      </div>
    );
  };

  const special =
    state === 'empty' ? (
      <StateBlock title="No messages yet" body="Conversations with homeowners show up here." />
    ) : state === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load messages"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : state === 'loading' ? (
      <div className="hc-v15-loading">
        <SkeletonCard label="Loading messages" />
        <SkeletonCard label="Loading messages" />
      </div>
    ) : null;

  const view = (
    <MessagesView
      viewer={PRO}
      side="pro"
      chats={chatsFor(PRO)}
      chatId={chatId}
      convoId={convoId}
      onOpen={open}
      groups={groups}
      fresh={false}
      mobile={mobile}
      tools={tools}
      spanish={spanish}
      rule={rule}
      empty={<StateBlock title="No messages yet" body="Conversations with homeowners show up here." />}
      composerSlot={slot}
    />
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle={special || !chat || !chatId ? 'Messages' : chatTitle(chat, PRO)}
        onBack={() => (chatId && !special ? open(null) : navigate(screenPath('V11', 'pro') + keep))}
        aboveTabs={chatId && !special ? <div ref={setSlot} /> : undefined}
      >
        <h1 className="hc-visually-hidden">Messages</h1>
        {special ?? view}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Messages"
      subtitle="One chat per customer; each quote is a conversation, open through its warranty"
      breadcrumb={<ConsoleBreadcrumb parent="Jobs" parentTo={`${screenPath('V11', 'pro')}${keep}`} current="Messages" />}
    >
      {special ?? view}
    </ProAppWebPage>
  );
}
