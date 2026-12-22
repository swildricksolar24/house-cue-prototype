import { useState } from 'react';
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
import { addDays, alertsLabel, dayLabel, daysBetween, docFacts, money, nudgeTask, TODAY, type DocFacts, type Task, type TaskLink, type WaitingOn } from './_tasks';
import './_task-kinds.css';

/*
 * Review change: a follow-up and a reminder each get an Overview of their own (a task keeps Details, Steps and Notes).
 * A follow-up is about a pro and what you're waiting for from them; a reminder is about a date, what it's for and what
 * the document behind it says. This file holds what those need: the pro's conversation, the message you send them,
 * a document's facts, and the steps you write yourself (any task).
 */

/* ---------- follow-ups: the pro, their conversation and the message you send ---------- */

const NOT_A_PRO = /^(Draft|Finding pros|Visit booked|Getting quotes|Quote sent)/i;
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

const NUDGE: Record<WaitingOn | 'none', (pro: string, what: string) => string> = {
  Quote: (pro, what) => `Hi ${pro}, just checking in on the quote for ${what}. Any update?`,
  'Visit date': (pro, what) => `Hi ${pro}, could you let me know when you can come out for ${what}?`,
  Invoice: (pro, what) => `Hi ${pro}, could you send the invoice for ${what} when you get a chance?`,
  'Warranty papers': (pro, what) => `Hi ${pro}, could you send the warranty papers for ${what}? I’d like to keep them with my records.`,
  'Call back': (pro, what) => `Hi ${pro}, could you give me a call back about ${what}? Thanks!`,
  Other: (pro, what) => `Hi ${pro}, just following up on ${what}.`,
  none: (pro, what) => `Hi ${pro}, just following up on ${what}.`,
};
/** The pro's answer in the prototype, so a nudge gets one */
const ANSWER: Record<WaitingOn | 'none', string> = {
  Quote: 'Sorry for the wait! I’ve just sent the quote over. Let me know if you have any questions.',
  'Visit date': 'I can come Tuesday between 9 and 11. Does that work for you?',
  Invoice: 'Just sent it over. Thanks again for having us out!',
  'Warranty papers': 'I’ve added the warranty papers to your project. Keep them with your records.',
  'Call back': 'Will do. I’ll call you this afternoon.',
  Other: 'Thanks for checking in! I’ll get back to you today.',
  none: 'Thanks for checking in! I’ll get back to you today.',
};
/** "the quote", "a visit date" … for "Got the quote?" */
export const WAITING_WORD: Record<WaitingOn, string> = {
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
  send: (text: string) => void;
};

/** The pro behind a follow-up's project, their conversation about it, and sending them a message */
export function useFollowUp(t: Task, fresh: boolean, applianceId?: string): FollowUp {
  useMessagesChanged();
  const project = t.project ?? t.links.find((l) => l.kind === 'Project');
  const named = project?.detail?.split(' · ')[0];
  const pro = named && !NOT_A_PRO.test(named) ? named : undefined;
  const proId = pro ? Object.keys(PARTIES).find((k) => PARTIES[k].name === pro && PARTIES[k].role === 'pro') : undefined;
  const chat = proId && !fresh ? chatsFor(OWNER).find((c) => c.kind === 'pro' && isMember(c, proId)) : undefined;
  const related = chat ? convosForTask(t.id, fresh, applianceId, project?.id).filter((c) => c.chatId === chat.id) : [];
  const all = chat ? convosOf(chat.id) : [];
  const convo =
    all.find((c) => !!project?.ref && c.project === project.ref) ?? related.find((c) => c.status !== 'closed') ?? related[0] ?? all.find((c) => c.id === chat?.current) ?? all.at(-1);
  const msgs = chat && convo ? messagesOf(chat.id, OWNER).filter((m) => m.convoId === convo.id) : [];
  const fromPro = (m: Message) => m.from !== OWNER && m.from !== 'agent' && m.from !== 'system' && PARTIES[m.from]?.role !== 'household';
  const lastFromPro = msgs.filter(fromPro).at(-1);
  const lastFromYou = msgs.filter((m) => m.from === OWNER).at(-1);
  const quiet = lastFromYou && (!lastFromPro || lastFromYou.at > lastFromPro.at);
  const what = project ? project.title.charAt(0).toLowerCase() + project.title.slice(1) : t.title.toLowerCase();
  return {
    project,
    pro,
    chatId: chat?.id,
    convoId: convo?.id,
    lastFromPro,
    lastFromYou,
    quietDays: quiet ? daysSince(lastFromYou!) : null,
    replied: !!t.nudged && !!lastFromPro && !!lastFromYou && lastFromPro.at > lastFromYou.at,
    nudgeText: pro ? NUDGE[t.waitingOn ?? 'none'](pro, what) : '',
    send: (text) => {
      if (!pro || !project) return;
      let ids = chat && convo ? { chatId: chat.id, convoId: convo.id } : null;
      const who = proId ?? slug(pro);
      // A pro with no chat yet (the sample HVAC plan's Desert Air): their chat starts with this message
      if (!ids) {
        registerParty(who, { name: pro, role: 'pro', sub: 'Pro' });
        ids = ensureQuoteConvo(who, project.ref ?? project.id, project.title, []);
      }
      const { chatId, convoId } = ids;
      sendMessage(chatId, convoId, OWNER, text.trim());
      nudgeTask(fresh, t, pro);
      // The pro answers in the prototype
      window.setTimeout(() => sendMessage(chatId, convoId, who, ANSWER[t.waitingOn ?? 'none']), 1500);
      openConvoDock(chatId, convoId);
    },
  };
}

/** Message Pro: what to send, written for what you're waiting on (yours to change) */
export function MessageProDialog({ fu, onSent, onCancel }: { fu: FollowUp; onSent: () => void; onCancel: () => void }) {
  return (
    <FormDialog
      title={`Message ${fu.pro}`}
      description={fu.project ? `About ${fu.project.title}${fu.project.ref ? ` (${fu.project.ref})` : ''}. It goes to your conversation with them.` : undefined}
      values={{ text: fu.nudgeText }}
      submitLabel="Send"
      fields={[
        {
          key: 'text',
          label: 'Message',
          missingText: 'Write your message.',
          field: { kind: 'custom', render: (value, onChange, _v, error) => <Input type="multiline" rows={4} label="Message" value={value} error={error} onValueChange={onChange} /> },
        },
      ]}
      onSave={(v) => {
        fu.send(v.text);
        onSent();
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
    .map((d) => addDays(day, -d))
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

const readList = (v: string): string[] => {
  try {
    return JSON.parse(v) as string[];
  } catch {
    return [];
  }
};
function StepListField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = readList(value);
  const set = (next: string[]) => onChange(JSON.stringify(next));
  const move = (i: number, by: number) => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set(next);
  };
  return (
    <div className="hc-step-list">
      <ol className="hc-step-list__rows">
        {list.map((s, i) => (
          <li key={i} className="hc-step-list__row">
            <span className="hc-small hc-muted hc-step-list__no">{i + 1}.</span>
            <Input label={`Step ${i + 1}`} hideLabel placeholder="What to do" value={s} onValueChange={(x) => set(list.map((y, j) => (j === i ? x : y)))} autoFocus={i === list.length - 1 && s === ''} />
            <button type="button" className="hc-step-list__btn hc-focus-ring" aria-label={`Move step ${i + 1} up`} title="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
              <Icon name="arrow-back" size={16} className="hc-step-list__up" />
            </button>
            <button type="button" className="hc-step-list__btn hc-focus-ring" aria-label={`Move step ${i + 1} down`} title="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
              <Icon name="arrow-back" size={16} className="hc-step-list__down" />
            </button>
            <button type="button" className="hc-step-list__btn hc-focus-ring" aria-label={`Remove step ${i + 1}`} title="Remove" onClick={() => set(list.filter((_, j) => j !== i))}>
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => set([...list, ''])}>
        Add Step
      </Button>
    </div>
  );
}

/** Edit Steps: add, reword, reorder and remove; ticks stay with their step */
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
