import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { UserBubble } from '../../../components/UserBubble/UserBubble';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V31-request-thread.css';

type Message = { id: number; from: 'agent' | 'pro' | 'homeowner' | 'call'; text: string };

/** As drawn (web): the agent's intro, the pro's question, the agent's answer from the home record, then the homeowner */
const THREAD: Message[] = [
  { id: 1, from: 'agent', text: 'I’m the HouseCue assistant for Dana R. at 2218 W Palm Ln. Ask me about the job.' },
  { id: 2, from: 'pro', text: 'Gas or electric? Any shut-off issues?' },
  { id: 3, from: 'agent', text: 'Electric, 240 V. The shut-off valve was replaced in 2024.' },
  { id: 4, from: 'homeowner', text: 'Thursday at 9 works for me.' },
];

/** Messages that try to take the job off HouseCue (the note: "Off-platform proposal → rule shown") */
const OFF_PLATFORM = /\b(cash|venmo|zelle|paypal|cash ?app|off (the )?(app|platform)|outside (the )?app|my (cell|number)|text me|call me)\b/i;
/** Messages asking for the homeowner's phone (the note: "Phone shared on consent") */
const ASKS_PHONE = /\b(phone|number)\b/i;

const NAMES: Record<Exclude<Message['from'], 'pro'>, string> = {
  agent: 'HouseCue agent',
  homeowner: 'Homeowner joined',
  call: 'Call logged',
};

/**
 * V31 Request thread — Figma J2 mobile 216:4448, web 216:6230 (B7 masters 211:24551 / 211:24552, section 50:6169).
 * P0, under Requests (Requests active, as drawn). Entry: a request's "Ask a question" on V09 Requests (?request=); the
 * breadcrumb "Requests / Questions" and the phone's back arrow go back to V09 with that request selected.
 * Web: "Questions · water heater not heating · Before booking. The agent answers from the home record and relays the
 * rest.", Log a call / Quote (→ V10 Quote builder for the request); a Request card (Area, Quote by, Homeowner phone
 * "Shared only with their consent", Street address "Shown at booking"), the "Keep it on HouseCue" rule; the thread
 * (HC/Agent Card for the agent and the homeowner, HC/User Bubble for the pro) and a Message field ("Ask a question").
 * Phone: "Questions" app bar, the request line, the thread, Log a call and the Message field.
 * The note's key states, live: sending a question gets the agent's reply: "relayed" (it isn't in the home record,
 * copy written to the note); a question about the phone number → the agent says it's shared only with consent; an
 * off-platform proposal (cash, Venmo, "text me", …) → the agent doesn't pass it on and the "Keep it on HouseCue" rule is
 * shown (on the phone too). Log a call opens a short form and adds a "Call logged" line to the thread.
 * ?state=phone-shared (the homeowner consented: Homeowner phone shows their number, and a line in the thread),
 * ?state=declined (the homeowner declined direct contact: "warned once, then reviewed", the Message field still goes to
 * the agent). Not built: abusive message → flagged (AD19 is an admin screen).
 * Review changes: the phone shows the homeowner's "Thursday at 9 works for me." too (the same thread on both; Figma's
 * phone stops at the agent's answer); a Send button next to the Message field (Enter sends too). Figma draws one
 * request; ?request= is carried to the breadcrumb, back and Quote, and the thread is the water heater's.
 */
// Review change: a new pro who isn't live yet has no requests, so they see this page empty (ProNotLivePage, Finish setting up) instead of questions with Dana R. about a water heater request at 2218 W Palm Ln
export default function RequestThreadScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="requests" title="Questions" subtitle="Not live yet" emptyTitle="No questions yet" body="Once you go live, you can ask homeowners about a request here before you quote." />
  ) : (
    <RequestThread {...props} />
  );
}

function RequestThread(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const phoneShared = state === 'phone-shared';
  const declined = state === 'declined';
  const requestId = params.get('request') ?? 'water-heater';

  const [messages, setMessages] = useState<Message[]>(() =>
    phoneShared
      ? [...THREAD, { id: 5, from: 'agent', text: 'Dana shared her phone with you: 602-555-0148. The street address is shown at booking.' }]
      : THREAD,
  );
  const [draft, setDraft] = useState('');
  const [offPlatform, setOffPlatform] = useState(false);
  const [logging, setLogging] = useState(false);
  const [callNote, setCallNote] = useState('');

  const query = `?${from ? `from=${from}&` : ''}request=${requestId}`;
  const requests = `${screenPath('V09', 'pro')}${query}`;
  const quote = `${screenPath('V10', 'pro')}${query}`;

  const add = (m: Omit<Message, 'id'>[]) =>
    setMessages((list) => [...list, ...m.map((x, i) => ({ ...x, id: list.length + i + 1 }))]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    if (OFF_PLATFORM.test(text)) {
      setOffPlatform(true);
      add([
        { from: 'pro', text },
        { from: 'agent', text: 'I can’t pass that on. Booking and payment stay on HouseCue, so you and Dana are both protected.' },
      ]);
    } else if (ASKS_PHONE.test(text) && !phoneShared) {
      add([
        { from: 'pro', text },
        { from: 'agent', text: 'Dana’s phone is shared only with her consent. I’ve asked her; you’ll see it here if she agrees.' },
      ]);
    } else {
      add([
        { from: 'pro', text },
        { from: 'agent', text: 'That isn’t in the home record, so I’ve asked Dana. Her answer will show up here.' },
      ]);
    }
  };

  const logCall = (e: FormEvent) => {
    e.preventDefault();
    add([{ from: 'call', text: callNote.trim() || 'Call with Dana R.' }]);
    setCallNote('');
    setLogging(false);
  };

  const rule = (
    <Banner tone="warning" title="Keep it on HouseCue">
      Taking this job off HouseCue forfeits protection, brings a warning (removal if repeated) and a conversion fee at your
      plan rate.
    </Banner>
  );
  const declinedBanner = declined && (
    <Banner tone="warning" title="Dana declined direct contact">
      Your messages go to the agent, who relays them. Contacting her another way is reviewed.
    </Banner>
  );

  const thread = (
    <ol className="hc-v31-thread" aria-label="Messages">
      {messages.map((m) => (
        <li key={m.id}>
          {m.from === 'pro' ? <UserBubble>{m.text}</UserBubble> : <AgentCard name={NAMES[m.from]}>{m.text}</AgentCard>}
        </li>
      ))}
    </ol>
  );

  const logForm = logging && (
    <form className="hc-v31-log" onSubmit={logCall}>
      <Input label="What did you talk about?" value={callNote} onValueChange={setCallNote} placeholder="Call with Dana R." />
      <div className="hc-pro-buttons">
        <Button type="submit">Log call</Button>
        <Button variant="secondary" onClick={() => setLogging(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );

  const composer = (
    <form className="hc-v31-composer" onSubmit={send}>
      <Input label="Message" placeholder="Ask a question" value={draft} onValueChange={setDraft} />
      <Button type="submit" variant="secondary" disabled={!draft.trim()}>
        Send
      </Button>
    </form>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="requests" appTitle="Questions" onBack={() => navigate(requests)}>
        <h1 className="hc-visually-hidden">Questions · water heater not heating</h1>
        <p className="hc-medium-semibold">Water heater not heating · Phoenix 85016</p>
        {declinedBanner}
        {offPlatform && rule}
        {thread}
        {logForm}
        {!logging && (
          <div>
            <Button variant="secondary" onClick={() => setLogging(true)}>
              Log a call
            </Button>
          </div>
        )}
        {composer}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="requests"
      title="Questions · water heater not heating"
      subtitle="Before booking. The agent answers from the home record and relays the rest."
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Questions" />}
      actions={
        <>
          <Button variant="secondary" onClick={() => setLogging(true)}>
            Log a call
          </Button>
          <Button onClick={() => navigate(quote)}>Quote</Button>
        </>
      }
    >
      <div className="hc-web__cols">
        <div className="hc-v31-web__side">
          <ProCard title="Request">
            <ProKeyValues
              rows={[
                { key: 'Area', value: 'Phoenix 85016' },
                { key: 'Quote by', value: 'Wed 9:00 PM' },
                { key: 'Homeowner phone', value: phoneShared ? '602-555-0148' : 'Shared only with their consent' },
                { key: 'Street address', value: 'Shown at booking' },
              ]}
            />
          </ProCard>
          {rule}
        </div>
        <div className="hc-web__col">
          {declinedBanner}
          {thread}
          {logForm}
          {composer}
        </div>
      </div>
    </ProAppWebPage>
  );
}
