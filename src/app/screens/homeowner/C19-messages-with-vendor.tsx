import { useEffect, useState, type FormEvent } from 'react';
import { ExplainedTitle } from '../../shells/Explainer';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { UserBubble } from '../../../components/UserBubble/UserBubble';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { homeownerPaths } from '../../shells/navPaths';
import { markSeen } from '../../shells/navNews';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { PropertyScopeBar, usePropertyScope } from './_property-scope';
import { usePropertyMenu } from './_property-menu';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C19-messages-with-vendor.css';

/*
 * C19 Messages with vendor — Figma batch B4 (33:346). J1 Job in progress step 3 (mobile 217:31111, web 217:31819) and
 * Emergency step 3 (218:16170 / 218:16609, same frame). No state frames drawn.
 */

const VENDOR = 'Zephyrline HVAC';

export default function MessagesWithVendor(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: the new homeowner (New homeowner on the shortcuts panel) has added no items
  const fresh = useNewUser() === 'homeowner';
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  // Review change: one property's messages (?home=, from its page): the thread with Zephyrline is the first property's
  const scope = usePropertyScope();
  // Review change: a property's Messages keeps the property's side menu
  const propertyMenu = usePropertyMenu({ active: 'messages' });
  const scopeBar = <PropertyScopeBar what="Messages" allTo={homeownerPaths.messages} />;
  // Opening it clears the side menu's dot
  useEffect(() => markSeen('messages'), []);
  const none = !scope.hasRecords && (
    <StateBlock title="No messages for this property yet" body="When you message a pro about a project at this property, the conversation shows up here." />
  );

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setSent((s) => [...s, text]);
    setDraft('');
  };

  const thread = (
    <div className="hc-c19-thread">
      <AgentCard name={VENDOR}>On my way, about 12 minutes out.</AgentCard>
      <UserBubble>Great, the side gate is open.</UserBubble>
      <AgentCard name={VENDOR}>Found it: the run capacitor is failing. Photo below. I sent you a change order.</AgentCard>
      <ImagePlaceholder label="Photo from the pro" height={device === 'mobile' ? 118 : 160} />
      {/* Review change: for the new homeowner, who hasn't added the AC's model, the agent says "That part fits your AC"
          (was "fits your Trane XR14", the demo homeowner's unit) */}
      <AgentCard>{`That part fits your ${fresh ? 'AC' : 'Trane XR14'}, and $185 is in the usual range.`}</AgentCard>
      {sent.map((m, i) => (
        <UserBubble key={i}>{m}</UserBubble>
      ))}
    </div>
  );

  const composer = (
    <form className="hc-c19-composer" onSubmit={send}>
      <input
        className="hc-c19-composer__input"
        aria-label="Message"
        placeholder="Message"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      {device === 'mobile' && (
        <button type="button" className="hc-c19-composer__voice" aria-label="Voice message" disabled>
          <span className="hc-c19-composer__mic" aria-hidden />
        </button>
      )}
      <Button type="submit">Send</Button>
    </form>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: none ? 'Messages' : VENDOR }} tab="jobs" padding={none ? undefined : 'none'}>
        {none ? (
          <>
            {scopeBar}
            {none}
          </>
        ) : (
        <div className="hc-c19-mobile">
          {scopeBar}
          {thread}
          <div className="hc-c19-mobile__composer">{composer}</div>
        </div>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={scope.home ? 'house' : 'messages'} section={scope.home ? propertyMenu.menu : undefined}>
      <div className="hc-web">
        <ExplainedTitle k="messages">
          <h1 className="hc-h2">{none ? 'Messages' : `Messages with ${VENDOR}`}</h1>
        </ExplainedTitle>
        {scopeBar}
        {none || (
        <div className="hc-web__cols">
          <Card className="hc-c19-web__chat" padding="large" gap={4}>
            {thread}
            {composer}
          </Card>
          <aside className="hc-c19-web__side">
            <Card className="hc-c19-card--side" padding="large" gap={4}>
              <h2 className="hc-large-bold">This project</h2>
              <ol className="hc-c19-steps">
                <TimelineStep state="current" title="In progress" meta="Started 9:50 AM" />
              </ol>
              <DetailRow label="Change order" value="+$185 · waiting for you" actionLabel="Review" onAction={() => flow.go('C18')} />
            </Card>
            <Banner tone="info" title="Pay only in HouseCue">
              Your hold, warranty and dispute help only cover payments made in the app.
            </Banner>
          </aside>
        </div>
        )}
      </div>
      {scope.home && propertyMenu.panel}
    </WebShell>
  );
}
