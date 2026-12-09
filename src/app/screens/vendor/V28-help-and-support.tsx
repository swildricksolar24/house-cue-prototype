import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { Switch } from '../../../components/Switch/Switch';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProChip, useProFrom } from './_pro-signup';
import './V28-help-and-support.css';

type Channel = 'chat' | 'email' | 'callback';

/** Popular articles as drawn (the phone draws the first three) */
const ARTICLES = ['Getting paid and holdbacks', 'Your score and tier', 'Disputes and appeals', 'Free and Pro plans'];

const CHANNELS: { id: Channel; title: string; description: string; action: string; sent: string }[] = [
  { id: 'chat', title: 'Chat', description: 'Usually replies in 5 minutes', action: 'Start chat', sent: 'Chat started' },
  { id: 'email', title: 'Email', description: 'Within 1 business day', action: 'Send email', sent: 'Email sent' },
  { id: 'callback', title: 'Call me back', description: 'Weekdays 7 AM – 7 PM', action: 'Request a call back', sent: 'Call back requested' },
];

/** What can be attached (the note: the related job, payout or dispute); the first is drawn */
const ATTACHABLE = ['Water heater repair · Nov 20', 'Payout · $361.80 · Nov 20', 'Chargeback · J-20931', 'Nothing attached'];

const TOPICS = [
  { value: 'payouts', label: 'Topic: payouts' },
  { value: 'jobs', label: 'Topic: a job' },
  { value: 'score', label: 'Topic: score input or profile claim' },
  { value: 'account', label: 'Topic: account and plan' },
];

/**
 * V28 Help and support — Figma J2 mobile 217:13873, web 217:15706 (B7 masters 211:24547 / 211:24548; section 50:5664).
 * P0, under Account as drawn (Account active): breadcrumb "Account / Help and support" and the phone's back go to Settings
 * (V24). Web: "Help and support", Search help, Popular (4 articles), Contact support (Chat / Email / Call me back, the
 * attached job with Change, Topic, Urgent: safety issue on site, Start chat) and the score-input / profile-claim note.
 * Phone: "Help", search, 3 articles, Chat / Call me back (no Email, as drawn), Attached + Change, the urgent switch.
 * The note's key states: Contact by channel (the button follows it: Start chat / Send email / Request a call back);
 * linked object attached (Change offers the job, its payout, the open chargeback or nothing); safety incident → urgent
 * (switch on: a warning, copy written to the note); score-input and claim disputes filed here ("File it here" sets the
 * topic); ticket history (not drawn: Your tickets, one past ticket, and the new one once sent). Sending answers in place.
 * Review changes: search filters the articles ("No articles match" when none); articles have no pages yet: disabled.
 * Not shown: Spanish articles and translated tickets (one language in the prototype). States: ?state=urgent.
 */
export default function HelpAndSupport(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const settings = `${screenPath('V24', 'pro')}${keep}`;

  const [query, setQuery] = useState('');
  const [channel, setChannel] = useState<Channel>('chat');
  const [attached, setAttached] = useState(ATTACHABLE[0]);
  const [changing, setChanging] = useState(false);
  const [topic, setTopic] = useState('payouts');
  const [urgent, setUrgent] = useState((screenState as string) === 'urgent');
  const [sent, setSent] = useState<string | null>(null);

  const channels = mobile ? CHANNELS.filter((c) => c.id !== 'email') : CHANNELS;
  const current = CHANNELS.find((c) => c.id === channel) ?? CHANNELS[0];
  const articles = (mobile ? ARTICLES.slice(0, 3) : ARTICLES).filter((a) => a.toLowerCase().includes(query.trim().toLowerCase()));

  const send = () => {
    const topicLabel = TOPICS.find((t) => t.value === topic)?.label.replace('Topic: ', '') ?? '';
    setSent(`${urgent ? 'Urgent · ' : ''}${mobile ? attached : topicLabel.charAt(0).toUpperCase() + topicLabel.slice(1)}`);
  };

  const search = (
    <Input type="search" label="Search help" placeholder="Search articles" value={query} onValueChange={setQuery} />
  );
  const articleRows =
    articles.length === 0 ? (
      <p className="hc-small hc-muted">No articles match “{query.trim()}”.</p>
    ) : (
      <div className="hc-v28-rows">
        {articles.map((a) => (
          <div key={a} className="hc-v28-row-disabled" title={NOT_BUILT} aria-disabled="true">
            <ListRow icon="document" title={a} />
          </div>
        ))}
      </div>
    );

  const sentBanner = sent && (
    <Banner tone="success" title={current.sent}>
      Your ticket is open: {sent}. {channel === 'chat' ? 'A support agent joins in about 5 minutes.' : channel === 'email' ? 'We reply within 1 business day.' : 'We call you back weekdays 7 AM – 7 PM.'}
    </Banner>
  );

  const urgentBanner = urgent && !sent && (
    <Banner tone="warning" title="Urgent: safety issue on site">
      A person picks this up first. If anyone is in danger, call 911 now.
    </Banner>
  );

  const attachment = (
    <>
      <div className="hc-v28-attached">
        <div>
          <p className="hc-small hc-muted">Attached</p>
          <p className="hc-medium">{attached}</p>
        </div>
        <button type="button" className="hc-v28-link hc-focus-ring" aria-expanded={changing} onClick={() => setChanging((c) => !c)} disabled={!!sent}>
          Change
        </button>
      </div>
      {changing && (
        <div className="hc-pro-chips" role="group" aria-label="Attach">
          {ATTACHABLE.map((a) => (
            <ProChip
              key={a}
              label={a}
              selected={attached === a}
              onClick={() => {
                setAttached(a);
                setChanging(false);
              }}
            />
          ))}
        </div>
      )}
    </>
  );

  const channelCards = (
    <div className="hc-v28-channels" role="radiogroup" aria-label="Contact support by">
      {channels.map((c) => (
        <OptionCard key={c.id} title={c.title} description={c.description} selected={channel === c.id} disabled={!!sent} onClick={() => setChannel(c.id)} />
      ))}
    </div>
  );

  const urgentSwitch = (
    <Switch label="Urgent: safety issue on site" checked={urgent} onCheckedChange={setUrgent} disabled={!!sent} />
  );

  // Ticket history (the note; not drawn)
  const tickets = (
    <ProCard title="Your tickets">
      <div className="hc-v28-rows">
        {sent && <ListRow icon="chat" title={sent} description={`${current.title} · open · today`} />}
        <ListRow icon="success" title="Payout timing" description="Chat · closed Nov 12" />
      </div>
    </ProCard>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="account"
        appTitle="Help"
        onBack={() => navigate(settings)}
        bottom={sent ? undefined : <BottomActions primaryLabel={current.action} onPrimary={send} />}
      >
        <h1 className="hc-visually-hidden">Help and support</h1>
        {sentBanner}
        {search}
        {articleRows}
        <h2 className="hc-large-bold hc-v28-heading">Contact support</h2>
        {channelCards}
        {attachment}
        <hr className="hc-v28-rule" />
        {urgentSwitch}
        {urgentBanner}
        {tickets}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="Help and support"
      subtitle="Articles in English and Spanish, or contact support with your job attached"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={settings} current="Help and support" />}
    >
      {sentBanner}
      <div className="hc-web__cols">
        <div className="hc-v28-web__col hc-web__col">
          {search}
          <ProCard title="Popular">{articleRows}</ProCard>
          {tickets}
        </div>
        <div className="hc-v28-web__col hc-web__col">
          <ProCard title="Contact support">
            {channelCards}
            {attachment}
            <hr className="hc-v28-rule" />
            <Select label="Topic" hideLabel options={TOPICS} value={topic} onValueChange={setTopic} disabled={!!sent} />
            {urgentSwitch}
            {urgentBanner}
            <div>
              <Button onClick={send} disabled={!!sent}>
                {current.action}
              </Button>
            </div>
            <p className="hc-small hc-muted">
              Disagree with a score input or a profile claim?{' '}
              <button type="button" className="hc-v28-link hc-focus-ring" disabled={!!sent} onClick={() => setTopic('score')}>
                File it here.
              </button>
            </p>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
