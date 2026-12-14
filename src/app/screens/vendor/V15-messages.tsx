import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { UserBubble } from '../../../components/UserBubble/UserBubble';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProNotLivePage, ProTable, useProFrom } from './_pro-signup';
import { PRO_JOBS, proJobPath, type ProJobId } from './V12-job-detail';
import './V15-messages.css';

type Msg = { id: number; from: 'me' | 'agent' | 'other' | 'call'; text: string; es?: string };
type Thread = { id: string; job: string; with: string; withLabel: string; last: string; jobId?: ProJobId; messages: Msg[] };

/** Threads, one per job. The water heater thread is drawn; the others are invented so selecting a row shows something */
const THREADS: Thread[] = [
  {
    id: 'water-heater',
    jobId: 'water-heater',
    job: 'Water heater repair',
    with: 'Pat L.',
    withLabel: 'Pat L. · household member',
    last: '9:12 AM',
    messages: [
      {
        id: 1,
        from: 'other',
        text: 'Is 9 AM still good? The gate code is in your job details.',
        es: '¿Sigue bien a las 9 AM? El código del portón está en los detalles del trabajo.',
      },
      { id: 2, from: 'me', text: 'Yes. Leaving at 8:35.' },
      {
        id: 3,
        from: 'agent',
        text: 'It’s a 50 gal electric heater, 9 years old, last flushed March 2025.',
        es: 'Es un calentador eléctrico de 50 galones, de 9 años, purgado por última vez en marzo de 2025.',
      },
    ],
  },
  {
    id: 'faucet',
    job: 'Faucet replacement',
    with: 'Homeowner',
    withLabel: 'Homeowner',
    last: 'Yesterday',
    messages: [
      { id: 1, from: 'other', text: 'The new faucet works great. Thanks for cleaning up.', es: 'El grifo nuevo funciona muy bien. Gracias por limpiar.' },
      { id: 2, from: 'me', text: 'Glad to hear it. Your warranty is in the job record.' },
    ],
  },
  {
    id: 'repipe',
    job: 'Estimate: repipe',
    with: 'Homeowner',
    withLabel: 'Homeowner',
    last: 'Nov 15',
    messages: [
      { id: 1, from: 'other', text: 'Can you look at the whole house next week?', es: '¿Puede revisar toda la casa la próxima semana?' },
    ],
  },
];

/** The rental job's thread (V12 rental → Message the payer), listed only when ?job=sink */
const SINK_THREAD: Thread = {
  id: 'sink',
  jobId: 'sink',
  job: PRO_JOBS.sink.title,
  with: 'Corinne V.',
  withLabel: 'Corinne V. · property manager (payer)',
  last: 'Nov 11',
  messages: [
    {
      id: 1,
      from: 'other',
      text: 'The tenant has the notice. Send any change order to me before you start.',
      es: 'La inquilina tiene el aviso. Envíeme cualquier orden de cambio antes de empezar.',
    },
  ],
};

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
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of the demo pro’s message threads with homeowners
export default function MessagesScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Messages" subtitle="Not live yet" emptyTitle="No messages yet" body="Once you go live, your messages with homeowners about their jobs show up here." />
  ) : (
    <Messages {...props} />
  );
}

function Messages(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const closed = state === 'closed';
  const sinkJob = params.get('job') === 'sink';
  const threads = sinkJob ? [SINK_THREAD, ...THREADS] : THREADS;

  const [selected, setSelected] = useState(sinkJob ? 'sink' : 'water-heater');
  const [extra, setExtra] = useState<Record<string, Msg[]>>({});
  const [draft, setDraft] = useState('');
  const [spanish, setSpanish] = useState(false);

  const thread = threads.find((t) => t.id === selected) ?? threads[0];
  const messages = [...thread.messages, ...(extra[thread.id] ?? [])];
  const jobId: ProJobId = thread.jobId ?? 'water-heater';
  const jobLink = proJobPath('V12', from, jobId);
  const report = `${screenPath('V52', 'pro')}${from ? `?from=${from}` : ''}`;
  const warranty = `${screenPath('V20', 'pro')}${from ? `?from=${from}` : ''}`;

  const add = (m: Omit<Msg, 'id'>) =>
    setExtra((x) => ({ ...x, [thread.id]: [...(x[thread.id] ?? []), { ...m, id: Date.now() }] }));
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    add({ from: 'me', text: draft.trim() });
    setDraft('');
  };

  const rule = (long: boolean) => (
    <Banner tone="warning" title="Off-platform payment flagged">
      {long
        ? 'Paying outside HouseCue forfeits protection and brings a warning, then removal on repeat, plus a conversion fee at your plan rate.'
        : 'Paying outside HouseCue forfeits protection and brings a warning, then removal, plus a conversion fee.'}
    </Banner>
  );
  const closedBanner = closed && (
    <Banner tone="info" title="This thread is closed">
      The warranty period for this job has ended. If the homeowner reports a problem, it comes in as a{' '}
      <Link className="hc-v15-link hc-focus-ring" to={warranty}>
        warranty callback
      </Link>
      .
    </Banner>
  );

  const list = (
    <ol className="hc-v15-thread" aria-label={`Messages · ${thread.job}`}>
      {messages.map((m) => (
        <li key={m.id}>
          {m.from === 'me' ? (
            <UserBubble>{m.text}</UserBubble>
          ) : m.from === 'call' ? (
            <p className="hc-small hc-muted hc-v15-call">{m.text}</p>
          ) : (
            <AgentCard name={m.from === 'agent' ? 'HouseCue agent' : thread.withLabel}>{spanish && m.es ? m.es : m.text}</AgentCard>
          )}
        </li>
      ))}
    </ol>
  );

  const composer = (placeholder: string, hideLabel: boolean) => (
    <form className="hc-v15-composer" onSubmit={send}>
      <Input
        label="Message"
        hideLabel={hideLabel}
        placeholder={placeholder}
        value={draft}
        onValueChange={setDraft}
        disabled={closed}
      />
      <Button type="submit" variant="secondary" disabled={closed || !draft.trim()}>
        Send
      </Button>
    </form>
  );

  const tools = (
    <div className="hc-v15-tools">
      <div className="hc-pro-buttons">
        <Button variant="secondary" disabled={closed} onClick={() => add({ from: 'call', text: `Call with ${thread.with} · logged to this job` })}>
          Call
        </Button>
        <Button variant="secondary" aria-pressed={spanish} onClick={() => setSpanish((s) => !s)}>
          {spanish ? 'Show original' : 'Translate'}
        </Button>
      </div>
      <Link className="hc-v15-link hc-focus-ring hc-small" to={report}>
        Report
      </Link>
    </div>
  );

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

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const job = PRO_JOBS[jobId];
    return (
      <ProAppMobilePage active="jobs" appTitle={special ? 'Messages' : thread.with} onBack={() => navigate(special ? screenPath('V11', 'pro') + (from ? `?from=${from}` : '') : jobLink)}>
        <h1 className="hc-visually-hidden">Messages</h1>
        {special ?? (
          <>
            <Link className="hc-v15-link hc-focus-ring hc-small" to={jobLink}>
              {thread.job} · {job.when.split(' · ')[0]}
            </Link>
            {closedBanner}
            {list}
            {rule(false)}
            {spanish && <p className="hc-small hc-muted">Translated to Spanish</p>}
            {composer('Write a message', false)}
            {tools}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Messages"
      subtitle="One thread per job, open through the warranty period"
      breadcrumb={
        <ConsoleBreadcrumb parent="Jobs" parentTo={`${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`} current="Messages" />
      }
    >
      {special ?? (
        <div className="hc-v15-cols">
          <div className="hc-v15-list">
            <ProTable
              head={['Job', 'With', 'Last']}
              rows={threads.map((t) => [
                <button
                  key="job"
                  type="button"
                  className={`hc-v15-pick hc-focus-ring${t.id === thread.id ? ' hc-v15-pick--on' : ''}`}
                  aria-current={t.id === thread.id ? 'true' : undefined}
                  onClick={() => setSelected(t.id)}
                >
                  {t.job}
                </button>,
                t.with,
                t.last,
              ])}
            />
          </div>
          <div className="hc-v15-main">
            <ProCard
              title={thread.job}
              aside={
                <Link className="hc-v15-link hc-focus-ring hc-small" to={jobLink}>
                  Open job
                </Link>
              }
            >
              {closedBanner}
              {list}
              {rule(true)}
              {spanish && <p className="hc-small hc-muted">Translated to Spanish</p>}
              {composer('Write a message · photos · voice note', true)}
              {tools}
            </ProCard>
          </div>
        </div>
      )}
    </ProAppWebPage>
  );
}
