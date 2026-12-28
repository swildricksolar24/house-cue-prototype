import { useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { FormDialog } from '../../shells/EditDialog';
import {
  convosForTask,
  convosOf,
  chatsFor,
  ensureQuoteConvo,
  isMember,
  messagesOf,
  OWNER,
  PARTIES,
  registerParty,
  sendMessage,
  useMessagesChanged,
  type Message,
} from '../../messages/store';
import { openConvoDock } from '../../messages/dockStore';
import { getOwnerJob } from '../../prototype/ownerJobs';
import { getProjectState } from './_project-state';
import { alertDay, alertsLabel, dayLabel, daysBetween, docFacts, money, nudgeTask, TODAY, type DocFacts, type FollowBy, type Task, type TaskLink, type WaitingOn } from './_tasks';
import './_task-kinds.css';

/*
 * Review change: a follow-up and a reminder each get an Overview of their own (a task keeps Details, Steps and Notes).
 * A follow-up is about a pro and what you're waiting for from them; a reminder is about a date, what it's for and what
 * the document behind it says. This file holds what those need: the pro's conversation, the message you send them,
 * a document's facts, and the steps you write yourself (any task).
 */

/* ---------- follow-ups: the pro, their conversation and the message you send ---------- */

const NOT_A_PRO = /^(Quote draft|Draft|Finding pros|Visit booked|Getting quotes|Quote sent)/i;
const dayOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** Days from a message to today (never less than 0) */
const daysSince = (m: Message) => Math.max(0, daysBetween(dayOf(m.at) > TODAY ? TODAY : dayOf(m.at), TODAY));
/** The day a message was sent (no later than today, in the prototype's calendar) */
export const msgDay = (m: Message) => (dayOf(m.at) > TODAY ? TODAY : dayOf(m.at));
export const agoText = (m: Message) => {
  const n = daysSince(m);
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const NUDGE: Record<string, (pro: string, what: string) => string> = {
  Quote: (pro, what) => `Hi ${pro}, just checking in on the quote for ${what}. Any update?`,
  'Visit date': (pro, what) => `Hi ${pro}, could you let me know when you can come out for ${what}?`,
  Invoice: (pro, what) => `Hi ${pro}, could you send the invoice for ${what} when you get a chance?`,
  'Warranty papers': (pro, what) => `Hi ${pro}, could you send the warranty papers for ${what}? I’d like to keep them with my records.`,
  'Call back': (pro, what) => `Hi ${pro}, could you give me a call back about ${what}? Thanks!`,
  Other: (pro, what) => `Hi ${pro}, just following up on ${what}.`,
  none: (pro, what) => `Hi ${pro}, just following up on ${what}.`,
};
/** The pro's answer in the prototype, so a nudge gets one */
const ANSWER: Record<string, string> = {
  Quote: 'Sorry for the wait! I’ve just sent the quote over. Let me know if you have any questions.',
  'Visit date': 'I can come Tuesday between 9 and 11. Does that work for you?',
  Invoice: 'Just sent it over. Thanks again for having us out!',
  'Warranty papers': 'I’ve added the warranty papers to your project. Keep them with your records.',
  'Call back': 'Will do. I’ll call you this afternoon.',
  Other: 'Thanks for checking in! I’ll get back to you today.',
  none: 'Thanks for checking in! I’ll get back to you today.',
};
/** "the quote", "a visit date" … for "Got the quote?" */
export const waitingWord = (w?: WaitingOn) => (w ? (WAITING_WORD[w] ?? w.charAt(0).toLowerCase() + w.slice(1)) : WAITING_WORD.Other);
const WAITING_WORD: Record<string, string> = {
  Quote: 'the quote',
  'Visit date': 'a visit date',
  Invoice: 'the invoice',
  'Warranty papers': 'the warranty papers',
  'Call back': 'your call back',
  Other: 'what you needed',
};

export type FollowUp = {
  project?: TaskLink;
  /** The pro's name, when the project names one */
  pro?: string;
  /** Their chat and the conversation about this, when there is one */
  chatId?: string;
  convoId?: string;
  lastFromPro?: Message;
  lastFromYou?: Message;
  /** You wrote last and they haven't answered: how many days */
  quietDays: number | null;
  /** They answered after you messaged them from here */
  replied: boolean;
  nudgeText: string;
  /** Review change: how to follow up (Text, Call, Email, Portal message), and whether the Agent does it */
  by: FollowBy;
  agent: boolean;
  /** The pro's phone (invented) */
  phone: string;
  /** The message the Agent sends for you */
  agentText: string;
  /** What to ask on a call: "Ask about the quote for water heater replacement." */
  ask: string;
  /** Sends it (a text or email leaves a copy in the conversation, with a line saying how it went) */
  send: (text: string, opts?: { asAgent?: boolean; channel?: FollowBy }) => void;
  /** You called them: what they said goes in the conversation */
  logCall: (notes: string) => void;
};
/** Review change: the pros' phones in the prototype (invented) */
const PRO_PHONE: Record<string, string> = { 'Copperwick Pipe Co.': '602-555-0131', 'Desert Air': '520-555-0172' };
export const FOLLOW_PAST: Record<FollowBy, string> = { Text: 'texted', Call: 'called', Email: 'emailed', 'Portal message': 'messaged' };
/** "Text", "Call", "Email", "Message": the first word of the follow-up's button */
export const FOLLOW_WORD: Record<FollowBy, string> = { Text: 'Text', Call: 'Call', Email: 'Email', 'Portal message': 'Message' };
export const followByLabel = (b: FollowBy) => (b === 'Portal message' ? 'Portal Message' : b);

/** Its vendor isn't on HouseCue (Tracking Only), so there's no conversation with them here */
export const offHouseCue = (l: TaskLink) => l.kind === 'Project' && !!getOwnerJob(l.id)?.outside && getProjectState(l.id).network !== 'in';

/** The pro behind a follow-up's project, their conversation about it, and sending them a message */
export function useFollowUp(t: Task, fresh: boolean, applianceId?: string): FollowUp {
  useMessagesChanged();
  const project = t.project ?? t.links.find((l) => l.kind === 'Project' || l.kind === 'Quote');
  const named = project?.detail?.split(' · ')[0];
  const pro = named && !NOT_A_PRO.test(named) ? named : undefined;
  const proId = pro ? Object.keys(PARTIES).find((k) => PARTIES[k].name === pro && PARTIES[k].role === 'pro') : undefined;
  const chat = proId && !fresh ? chatsFor(OWNER).find((c) => c.kind === 'pro' && isMember(c, proId)) : undefined;
  const related = chat ? convosForTask(t.id, fresh, applianceId, project?.id).filter((c) => c.chatId === chat.id) : [];
  const all = chat ? convosOf(chat.id) : [];
  const convo =
    all.find((c) => !!project?.ref && (c.project === project.ref || c.quote === project.ref)) ?? related.find((c) => c.status !== 'closed') ?? related[0] ?? all.find((c) => c.id === chat?.current) ?? all.at(-1);
  const msgs = chat && convo ? messagesOf(chat.id, OWNER).filter((m) => m.convoId === convo.id) : [];
  const fromPro = (m: Message) => m.from !== OWNER && m.from !== 'agent' && m.from !== 'system' && PARTIES[m.from]?.role !== 'household';
  const lastFromPro = msgs.filter(fromPro).at(-1);
  const lastFromYou = msgs.filter((m) => m.from === OWNER).at(-1);
  const quiet = lastFromYou && (!lastFromPro || lastFromYou.at > lastFromPro.at);
  const what = project ? project.title.charAt(0).toLowerCase() + project.title.slice(1) : t.title.toLowerCase();
  const ownerFirst = PARTIES[OWNER]?.name.split(' ')[0] ?? 'you';
  const fuPhone = (pro && (PRO_PHONE[pro] ?? PRO_PHONE[pro.replace(/\.$/, '')])) || '602-555-0100';
  const fu: FollowUp = {
    project,
    pro,
    chatId: chat?.id,
    convoId: convo?.id,
    lastFromPro,
    lastFromYou,
    quietDays: quiet ? daysSince(lastFromYou!) : null,
    replied: !!t.nudged && !!lastFromPro && !!lastFromYou && lastFromPro.at > lastFromYou.at,
    // A pro on HouseCue is messaged here; a vendor who isn't is texted, called or emailed
    by: project && offHouseCue(project) ? (t.followBy && t.followBy !== 'Portal message' ? t.followBy : 'Text') : 'Portal message',
    agent: t.followWho === 'The Agent',
    phone: fuPhone,
    agentText: '',
    ask: `Ask about ${waitingWord(t.waitingOn)} for ${what}.`,
    logCall: () => {},
    nudgeText: pro ? (NUDGE[t.waitingOn ?? 'none'] ?? ((p: string, w: string) => `Hi ${p}, just following up on ${w}: ${t.waitingOn!.charAt(0).toLowerCase()}${t.waitingOn!.slice(1)}?`))(pro, what) : '',
    send: (text, opts = {}) => {
      if (!pro || !project) return;
      let ids = chat && convo ? { chatId: chat.id, convoId: convo.id } : null;
      const who = proId ?? slug(pro);
      // A pro with no chat yet (the sample HVAC plan's Desert Air): their chat starts with this message
      if (!ids) {
        registerParty(who, { name: pro, role: 'pro', sub: 'Pro' });
        ids = ensureQuoteConvo(who, project.ref ?? project.id, project.title, []);
      }
      const { chatId, convoId } = ids;
      // A text or email leaves a line saying so, and the Agent's follow-up goes out for you (agent lines are private)
      const channel = opts.channel ?? 'Portal message';
      if (opts.asAgent || channel !== 'Portal message')
        sendMessage(chatId, convoId, 'system', `${opts.asAgent ? 'The HouseCue Agent' : 'You'} ${FOLLOW_PAST[channel]} ${pro}${channel === 'Text' || channel === 'Call' ? ` at ${fuPhone}` : ''}${opts.asAgent ? ` for ${ownerFirst}` : ''}.${channel !== 'Portal message' ? ' A copy is here.' : ''}`);
      sendMessage(chatId, convoId, OWNER, text.trim());
      nudgeTask(fresh, t, pro);
      // The pro answers in the prototype
      window.setTimeout(() => sendMessage(chatId, convoId, who, ANSWER[t.waitingOn ?? 'none'] ?? ANSWER.Other), 1500);
      openConvoDock(chatId, convoId);
    },
  };
  // The Agent writes as itself, for you: "Hi Copperwick Pipe Co., the HouseCue Agent here for Marty. Just checking…"
  fu.agentText = fu.nudgeText.replace(/^(Hi [^,]+), (\w)/, (_m, hi: string, c: string) => `${hi}, the HouseCue Agent here for ${ownerFirst}. ${c.toUpperCase()}`);
  fu.logCall = (notes) => {
    if (!pro) return;
    if (chat && convo) sendMessage(chat.id, convo.id, 'system', `You called ${pro} at ${fuPhone}.${notes.trim() ? ` What they said: ${notes.trim()}` : ''}`);
    nudgeTask(fresh, t, pro);
    if (chat && convo) openConvoDock(chat.id, convo.id);
  };
  return fu;
}

/**
 * Message Pro: what to send, written for what you're waiting on (yours to change). Review change: a follow-up by text or
 * email says where it goes; a copy stays in the conversation
 */
export function MessageProDialog({ fu, onSent, onCancel }: { fu: FollowUp; onSent: () => void; onCancel: () => void }) {
  const about = fu.project ? `About ${fu.project.title}${fu.project.ref ? ` (${fu.project.ref})` : ''}. ` : '';
  return (
    <FormDialog
      title={`${FOLLOW_WORD[fu.by === 'Call' ? 'Portal message' : fu.by]} ${fu.pro}`}
      description={
        fu.by === 'Text' ? `${about}It goes to their phone, ${fu.phone}. A copy stays in your conversation.` : fu.by === 'Email' ? `${about}It goes to their email. A copy stays in your conversation.` : `${about}It goes to your conversation with them.`
      }
      values={{ text: fu.nudgeText }}
      submitLabel="Send"
      fields={[
        {
          key: 'text',
          label: 'Message',
          missingText: 'Write your message.',
          field: { kind: 'custom', render: (value, onChange, _v, error) => <Input type="multiline" rows={4} label="Message" required value={value} error={error} onValueChange={onChange} /> },
        },
      ]}
      onSave={(v) => {
        fu.send(v.text, { channel: fu.by === 'Call' ? 'Portal message' : fu.by });
        onSent();
      }}
      onCancel={onCancel}
    />
  );
}

/** Review change: a follow-up by phone: the pro's number to call, then what they said, logged in the conversation */
export function CallProDialog({ fu, onLogged, onCancel }: { fu: FollowUp; onLogged: () => void; onCancel: () => void }) {
  return (
    <FormDialog
      title={`Call ${fu.pro}`}
      description={fu.project ? `About ${fu.project.title}${fu.project.ref ? ` (${fu.project.ref})` : ''}.` : undefined}
      values={{ notes: '' }}
      submitLabel="Log the Call"
      fields={[
        {
          key: 'phone',
          label: 'Phone',
          optional: true,
          field: {
            kind: 'custom',
            render: () => (
              <div className="hc-fu-call">
                <span className="hc-input__label">Phone</span>
                <a className="hc-fu-call__number hc-large-bold hc-focus-ring" href={`tel:${fu.phone.replace(/[^0-9]/g, '')}`}>
                  <Icon name="phone" size={20} />
                  {fu.phone}
                </a>
                <p className="hc-small hc-muted">{fu.ask}</p>
              </div>
            ),
          },
        },
        {
          key: 'notes',
          label: 'What They Said',
          optional: true,
          field: { kind: 'custom', render: (value, onChange) => <Input type="multiline" rows={3} label="What They Said" placeholder="Like: sending the quote Friday" value={value} onValueChange={onChange} helper="Optional. It’s saved in your conversation with them." /> },
        },
      ]}
      onSave={(v) => {
        fu.logCall(v.notes ?? '');
        onLogged();
      }}
      onCancel={onCancel}
    />
  );
}

/** The pro's latest words, with when; the conversation opens beside the page */
export function LatestReply({ fu }: { fu: FollowUp }) {
  const m = fu.lastFromPro;
  if (!m) return null;
  return (
    <figure className="hc-fu-latest">
      <figcaption className="hc-small hc-muted">
        {fu.pro} · {dayLabel(dayOf(m.at) > TODAY ? TODAY : dayOf(m.at))} · {agoText(m)}
      </figcaption>
      <blockquote className="hc-medium">“{m.text}”</blockquote>
      {fu.chatId && (
        <Button variant="link" onClick={() => openConvoDock(fu.chatId!, fu.convoId)}>
          Open the Conversation
        </Button>
      )}
    </figure>
  );
}

/* ---------- reminders: what the document says, the alerts, and the day's buttons ---------- */

/** The first document or budget item a task links to that we know the facts of */
export const factsOf = (t: Task): { link: TaskLink; facts: DocFacts } | undefined => {
  for (const link of t.links) {
    const facts = docFacts(link);
    if (facts) return { link, facts };
  }
  return undefined;
};
/** The next alert from today: "Dec 9" */
export function nextAlert(t: Task) {
  const day = t.snoozed ?? t.due;
  if (!day) return null;
  const next = [...(t.alerts ?? [])]
    .map((c) => alertDay(day, c))
    .filter((d) => d >= TODAY)
    .sort()[0];
  return next ?? null;
}
export const alertsSub = (t: Task) => {
  const next = nextAlert(t);
  return t.alerts?.length ? (next ? `Next ${dayLabel(next)}` : 'All sent') : undefined;
};
export { alertsLabel, money };

/** The document's facts, as a short list; the phone is a link, the number can be copied */
export function FactsList({ facts }: { facts: DocFacts }) {
  const rows: [string, React.ReactNode][] = [
    ['Provider', facts.provider],
    ...(facts.number ? ([['Number', facts.number]] as [string, string][]) : []),
    ...(facts.ends ? ([['Ends', dayLabel(facts.ends, true)]] as [string, string][]) : []),
    ...(facts.amount ? ([['Amount', facts.amount]] as [string, string][]) : []),
    ...(facts.needs ? ([['Needs', facts.needs]] as [string, string][]) : []),
    ...(facts.phone ? ([['Phone', <a href={`tel:${facts.phone.replace(/[^0-9+]/g, '')}`}>{facts.phone}</a>]] as [string, React.ReactNode][]) : []),
    ...(facts.website
      ? ([
          [
            'Website',
            <a href={`https://${facts.website}`} target="_blank" rel="noreferrer">
              {facts.website} ↗
            </a>,
          ],
        ] as [string, React.ReactNode][])
      : []),
  ];
  return (
    <dl className="hc-facts">
      {rows.map(([k, v]) => (
        <div key={k} className="hc-facts__row">
          <dt className="hc-small hc-muted">{k}</dt>
          <dd className="hc-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A reminder's pop-up for the day: who to call or where to go, then Mark Renewed, Mark Paid… */
export function DayDialog({ title, lead, facts, submitLabel, onSubmit, onCancel }: { title: string; lead: string; facts?: DocFacts; submitLabel: string; onSubmit: () => void; onCancel: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <FormDialog title={title} description={lead} fields={[]} values={{}} submitLabel={submitLabel} onSave={onSubmit} onCancel={onCancel}>
      <div className="hc-dayfacts">
      {facts && <FactsList facts={facts} />}
      {facts?.number && (
        <Button
          variant="tertiary"
          size="small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(facts.number!);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? 'Copied' : 'Copy the Number'}
        </Button>
      )}
      </div>
    </FormDialog>
  );
}

/** Add to Calendar: a calendar file for the day (an appointment) */
export function downloadEvent(t: Task) {
  const day = (t.snoozed ?? t.due ?? TODAY).replace(/-/g, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HouseCue//Prototype//EN', 'BEGIN:VEVENT', `UID:${t.id}@housecue.example`, `DTSTART;VALUE=DATE:${day}`, `SUMMARY:${t.title}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${slug(t.title) || 'reminder'}.ics`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- steps you write yourself (any task) ---------- */

export const readList = (v: string): string[] => {
  try {
    return JSON.parse(v) as string[];
  } catch {
    return [];
  }
};
/** Review change: the six dots you drag a step by */
const Grip = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden focusable="false">
    {[4, 8, 12].flatMap((y) => [6, 10].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}
  </svg>
);
/**
 * Review change: Edit Steps: drag a step by its handle (⋮⋮) to move it, or with the handle focused use ↑ and ↓; × removes
 * it. Was Move Up and Move Down buttons
 */
export function StepListField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = readList(value);
  const set = (next: string[]) => onChange(JSON.stringify(next));
  const rows = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [said, setSaid] = useState('');
  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return false;
    const next = [...list];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    set(next);
    return true;
  };
  const handleAt = (i: number) => rows.current?.querySelectorAll<HTMLElement>('.hc-step-list__grip')[i];
  // While dragging: the step goes where the pointer is, among the others' middles
  const onMove = (e: React.PointerEvent) => {
    if (dragging == null || !rows.current) return;
    const items = [...rows.current.children] as HTMLElement[];
    const to = items.filter((el, j) => j !== dragging && e.clientY > el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2).length;
    if (to !== dragging && move(dragging, to)) setDragging(to);
  };
  const drop = () => {
    if (dragging != null) setSaid(`Step moved to ${dragging + 1} of ${list.length}.`);
    setDragging(null);
  };
  return (
    <div className="hc-step-list">
      <ol ref={rows} className="hc-step-list__rows">
        {list.map((s, i) => (
          <li key={i} className={['hc-step-list__row', dragging === i && 'is-dragging'].filter(Boolean).join(' ')}>
            <button
              type="button"
              className="hc-step-list__btn hc-step-list__grip hc-focus-ring"
              aria-label={`Move step ${i + 1}. Drag it, or use the up and down arrow keys.`}
              title="Drag to move"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(i);
              }}
              onPointerMove={onMove}
              onPointerUp={drop}
              onPointerCancel={drop}
              onKeyDown={(e) => {
                const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
                if (!by) return;
                e.preventDefault();
                if (move(i, i + by)) {
                  setSaid(`Step moved to ${i + by + 1} of ${list.length}.`);
                  requestAnimationFrame(() => handleAt(i + by)?.focus());
                }
              }}
            >
              <Grip />
            </button>
            <span className="hc-small hc-muted hc-step-list__no">{i + 1}.</span>
            <Input label={`Step ${i + 1}`} hideLabel placeholder="What to do" value={s} onValueChange={(x) => set(list.map((y, j) => (j === i ? x : y)))} autoFocus={i === list.length - 1 && s === ''} />
            <button type="button" className="hc-step-list__btn hc-focus-ring" aria-label={`Remove step ${i + 1}`} title="Remove" onClick={() => set(list.filter((_, j) => j !== i))}>
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ol>
      {list.length === 0 && <p className="hc-small hc-muted">No steps. Add one, or save to have none.</p>}
      <p className="hc-visually-hidden" aria-live="polite">
        {said}
      </p>
      <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => set([...list, ''])}>
        Add Step
      </Button>
    </div>
  );
}

export function StepsDialog({ steps, plan, onSave, onCancel }: { steps: string[]; plan: boolean; onSave: (list: string[]) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title={steps.length ? 'Edit Steps' : 'Add Steps'}
      description={plan ? 'These came with the maintenance plan. Change them to fit your home; ticks stay with their step.' : 'Break it into steps you can tick off as you go.'}
      width="wide"
      values={{ steps: JSON.stringify(steps.length ? steps : ['']) }}
      submitLabel="Save Steps"
      fields={[{ key: 'steps', label: 'Steps', optional: true, field: { kind: 'custom', render: (value, onChange) => <StepListField value={value || '[]'} onChange={onChange} /> } }]}
      onSave={(v) => onSave(readList(v.steps))}
      onCancel={onCancel}
    />
  );
}
