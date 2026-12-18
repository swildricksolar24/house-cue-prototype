import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import type { IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { Switch } from '../../../components/Switch/Switch';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import { PRO_JOBS, proJobId, proJobPath } from './V12-job-detail';
import { proHelpArticleBodies, proHelpArticles } from '../../data/helpArticles';
import { useHelpArticles } from '../homeowner/_help-articles';
import { PRO_TICKETS, useProTickets, type ProTicket } from './_pro-tickets';
import { SupportChatDialog } from './_support-chat';
import './V28-help-and-support.css';

type Channel = 'chat' | 'email' | 'callback';

// Review change: each option has an icon (chat, email, phone), as on the homeowner Help's contact tiles
const CHANNELS: { id: Channel; icon: IconName; title: string; description: string; action: string; sent: string }[] = [
  { id: 'chat', icon: 'chat', title: 'Chat', description: 'Usually replies in 5 minutes', action: 'Start chat', sent: 'Chat started' },
  { id: 'email', icon: 'email', title: 'Email', description: 'Within 1 business day', action: 'Send email', sent: 'Email sent' },
  { id: 'callback', icon: 'phone', title: 'Call me back', description: 'Weekdays 7 AM – 7 PM', action: 'Request a call back', sent: 'Call back requested' },
];

/** The ticket a contact request opens (placeholder number) */
const NEW_TICKET = 'T-20452';

// Review change: the drop-down has a visible Topic/Issue label above it, so the options drop the 'Topic: ' prefix
const TOPICS = [
  { value: 'payouts', label: 'Payouts' },
  { value: 'jobs', label: 'A job' },
  { value: 'score', label: 'Score input or profile claim' },
  { value: 'account', label: 'Account and plan' },
];

/**
 * V28 Help and support — Figma J2 mobile 217:13873, web 217:15706 (B7 masters 211:24547 / 211:24548; section 50:5664).
 * P0, under Account as drawn (Account active): breadcrumb "Account / Help and support" and the phone's back go to Settings
 * (V24). Web: "Help and support", Search help, Popular (4 articles), Contact support (Chat / Email / Call me back, the
 * attached job with Change, Topic, Urgent: safety issue on site, Start chat).
 * Phone: "Help", search, 3 articles, Chat / Call me back (no Email, as drawn), Attached + Change, the urgent switch.
 * The note's key states: Contact by channel (the button follows it: Start chat / Send email / Request a call back);
 * linked object attached (Change offers the job, its payout, the open chargeback or nothing); safety incident → urgent
 * (switch on: a warning, copy written to the note); score-input and claim disputes filed here ("File it here" sets the
 * topic); ticket history (not drawn: Your tickets, one past ticket, and the new one once sent). Sending answers in place.
 * Review changes: search filters the articles ("No articles match" when none).
 * Review change: no "Disagree with a score input or a profile claim? File it here." note under Start chat (web).
 * Review change: no Attached job (Water heater repair · Nov 20 with Change) under the contact options, on web or phone;
 * the subtitle no longer mentions attaching a job.
 * Review change: Popular is formatted like the signed-out Help's Popular articles (shared _help-articles.tsx): the four
 * drawn articles with Published, Author and Rating (in columns when the card is 760px wide, else under the description)
 * and View, which opens the article with Was this helpful?; 3 to a page on the phone (as drawn), with a page stepper.
 * Not shown: Spanish articles and translated tickets (one language in the prototype). States: ?state=urgent.
 */
export default function HelpAndSupport(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const settings = `${screenPath('V24', 'pro')}${keep}`;
  const [params] = useSearchParams();
  const job = proJobId(params.get('job'));

  // Review change: the breadcrumb (and the phone's back) follows how you got here, ?via=: Account's Help and support
  // row (account), My score and tier (score), a job's On site page (onsite) or Claim your profile (claim). From the side
  // nav's Help (no ?via) Help is a main page of its own; the phone's back then goes to Account, where Help sits.
  const origin = ((): { crumb: ReactNode; back: string } => {
    const via = params.get('via');
    if (via === 'account')
      return { crumb: <ConsoleBreadcrumb parent="Account" parentTo={settings} current="Help and support" />, back: settings };
    if (via === 'score') {
      const score = `${screenPath('V36', 'pro')}${keep}`;
      return {
        crumb: (
          <ConsoleBreadcrumb parent="Account" parentTo={settings} trail={[{ label: 'My score and tier', to: score }]} current="Help and support" />
        ),
        back: score,
      };
    }
    if (via === 'onsite') {
      const onSite = proJobPath('V13', from, job);
      return {
        crumb: (
          <ConsoleBreadcrumb
            parent="Jobs"
            parentTo={`${screenPath('V11', 'pro')}${keep}`}
            trail={[
              { label: PRO_JOBS[job].title, to: proJobPath('V12', from, job) },
              { label: 'On site', to: onSite },
            ]}
            current="Help and support"
          />
        ),
        back: onSite,
      };
    }
    if (via === 'claim') {
      const claim = `${screenPath('V29', 'pro')}${keep}`;
      return { crumb: <ConsoleBreadcrumb parent="Claim your profile" parentTo={claim} current="Help and support" />, back: claim };
    }
    return { crumb: <ConsoleBreadcrumb parent="Help and support" current={null} />, back: settings };
  })();

  const [channel, setChannel] = useState<Channel>('chat');
  const [topic, setTopic] = useState('payouts');
  const [urgent, setUrgent] = useState((screenState as string) === 'urgent');
  const [sent, setSent] = useState<string | null>(null);
  // How the last request was sent. Review change: the form stays usable after sending (it locked, which read as the
  // page being disabled); only the button for a request just sent by email or call back is greyed out
  const [sentChannel, setSentChannel] = useState<Channel | null>(null);
  // Review change: Start chat opens the chat with support in a modal; Back to chat reopens it
  const [chatOpen, setChatOpen] = useState(false);

  const channels = mobile ? CHANNELS.filter((c) => c.id !== 'email') : CHANNELS;
  const current = CHANNELS.find((c) => c.id === channel) ?? CHANNELS[0];
  const sentAs = CHANNELS.find((c) => c.id === sentChannel) ?? current;
  const help = useHelpArticles({
    articles: proHelpArticles,
    bodies: proHelpArticleBodies,
    perPage: mobile ? 3 : 5,
    columns: !mobile,
    startQuery: params.get('q'),
    startArticle: params.get('read'),
  });

  const send = () => {
    const topicLabel = TOPICS.find((t) => t.value === topic)?.label ?? '';
    // The phone has no Topic, so its ticket is a general help request
    setSent(`${urgent ? 'Urgent · ' : ''}${mobile ? 'Help request' : topicLabel}`);
    setSentChannel(channel);
    if (channel === 'chat') setChatOpen(true);
  };
  // Chat selected and already started: the button reopens it; email or call back just sent: the button says so
  const chatStarted = !!sent && sentChannel === 'chat' && channel === 'chat';
  const alreadySent = !!sent && sentChannel === channel && channel !== 'chat';
  const chatDialog = chatOpen && (
    <SupportChatDialog
      ticket={NEW_TICKET}
      topic={mobile ? undefined : TOPICS.find((t) => t.value === topic)?.label}
      urgent={urgent}
      onClose={() => setChatOpen(false)}
    />
  );

  const search = (
    <Input type="search" label="Search help" placeholder="Search articles" value={help.query} onValueChange={help.setQuery} />
  );
  const articleRows = (
    <div className="hc-v28-articles hc-help-list--medium">
      {help.rows}
      {help.stepper}
    </div>
  );

  const sentBanner = sent && (
    <Banner tone="success" title={sentAs.sent}>
      Your ticket is open: {sent}. {sentChannel === 'chat' ? 'A support agent joins in about 5 minutes.' : sentChannel === 'email' ? 'We reply within 1 business day.' : 'We call you back weekdays 7 AM – 7 PM.'}
    </Banner>
  );

  const urgentBanner = urgent && (
    <Banner tone="warning" title="Urgent: safety issue on site">
      A person picks this up first. If anyone is in danger, call 911 now.
    </Banner>
  );

  const channelCards = (
    <div className="hc-v28-channels" role="radiogroup" aria-label="Contact support by">
      {channels.map((c) => (
        <OptionCard key={c.id} icon={c.icon} title={c.title} description={c.description} selected={channel === c.id} onClick={() => setChannel(c.id)} />
      ))}
    </div>
  );

  // Review change: the Urgent toggle sits at the top right of Contact support (web: the card's header; phone: the
  // heading's row); it was under the options
  const urgentSwitch = (
    <Switch
      className="hc-v28-urgent"
      // Review change: on web the label comes first and the toggle last, at the top right of the card
      switchPosition={mobile ? 'start' : 'end'}
      // Review change: the label reads just "Urgent" (web and phone); screen readers still hear the whole label
      label={<>Urgent<span className="hc-visually-hidden">: safety issue on site</span></>}
      checked={urgent}
      onCheckedChange={setUrgent}
    />
  );

  // Ticket history (the note; not drawn).
  // Review change: formatted like Popular (columns, View, a page stepper), with more tickets; a sent ticket goes first
  const sentTicket: ProTicket | null = sent
    ? {
        title: sent,
        number: NEW_TICKET,
        icon: 'chat',
        channel: sentAs.title,
        open: true,
        opened: 'Today',
        updated: 'Today',
        messages: [{ from: 'You', when: 'Today', text: 'Sent from Help and support. We reply here.' }],
      }
    : null;
  // Review change: a new pro (prototype/newUser.ts) has no past tickets, only one they send now
  const pastTickets = inProSetup() ? [] : PRO_TICKETS;
  const ticketList = useProTickets({
    tickets: sentTicket ? [sentTicket, ...pastTickets] : pastTickets,
    perPage: mobile ? 3 : 5,
    columns: !mobile,
  });
  const tickets = (
    <ProCard title="Your tickets">
      <div className="hc-v28-articles hc-help-list--medium">
        {sentTicket || pastTickets.length ? (
          <>
            {ticketList.rows}
            {ticketList.stepper}
          </>
        ) : (
          <p className="hc-medium hc-muted">No tickets yet. Anything you send support shows here.</p>
        )}
      </div>
    </ProCard>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="account"
        appTitle="Help"
        onBack={() => navigate(origin.back)}
        bottom={
          chatStarted ? (
            <BottomActions primaryLabel="Back to chat" onPrimary={() => setChatOpen(true)} />
          ) : alreadySent ? undefined : (
            <BottomActions primaryLabel={current.action} onPrimary={send} />
          )
        }
      >
        <h1 className="hc-visually-hidden">Help and support</h1>
        {sentBanner}
        {search}
        {articleRows}
        {help.dialog}
        {ticketList.dialog}
        {chatDialog}
        <div className="hc-v28-head">
          <h2 className="hc-large-bold hc-v28-heading">Contact support</h2>
          {urgentSwitch}
        </div>
        {urgentBanner}
        {channelCards}
        {tickets}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      // Review change: the side nav's Help row is highlighted here (Account was)
      active="help"
      title="Help and support"
      subtitle="Articles in English and Spanish, or contact support"
      breadcrumb={origin.crumb}
    >
      {sentBanner}
      <div className="hc-web__cols">
        <div className="hc-v28-web__col hc-web__col">
          {search}
          <ProCard title={help.searching ? 'Search results' : 'Popular'}>{articleRows}</ProCard>
          {tickets}
        </div>
        <div className="hc-v28-web__col hc-web__col">
          {/* Review change: 16px between everything in this card (cards use 8px) */}
          {/* Review change: Urgent is back at the top right of the card (the header), not beside the drop-down */}
          <ProCard className="hc-v28-contact" title="Contact support" aside={urgentSwitch}>
            {/* Review change: the Topic/Issue drop-down comes first, above the contact options */}
            <Select label="Topic/Issue" required options={TOPICS} value={topic} onValueChange={setTopic} />
            {urgentBanner}
            {channelCards}
            {/* Review change: a line under the contact options, then Start chat on its own row, full width */}
            <hr className="hc-v28-rule" />
            <div>
              <Button fullWidth onClick={chatStarted ? () => setChatOpen(true) : send} disabled={alreadySent}>
                {chatStarted ? 'Back to chat' : alreadySent ? current.sent : current.action}
              </Button>
            </div>
          </ProCard>
        </div>
      </div>
      {help.dialog}
      {ticketList.dialog}
      {chatDialog}
    </ProAppWebPage>
  );
}
