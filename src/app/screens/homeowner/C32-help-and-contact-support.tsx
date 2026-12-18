import { useState, type ReactNode } from 'react';
import { Explainer, ExplainedTitle } from '../../shells/Explainer';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { NOT_BUILT } from '../../shells/navPaths';
import { helpArticleBodies, type HelpArticle } from '../../data/helpArticles';
import type { ScreenProps } from '../registry';
import { PublicCard, PublicPage } from './_public-page';
import { useHelpArticles } from './_help-articles';
import { Card } from '../../../components/Card/Card';
import alicia from './assets/c32-support-alicia.jpg';
import jordan from './assets/c32-support-jordan.jpg';
import sam from './assets/c32-support-sam.jpg';
import './C32-help-and-contact-support.css';

/**
 * C32 Help and contact support — Figma mobile 218:16979, web 218:17679 (J1 Warranty / dispute, step 3). No state frames.
 * Review change: the signed-out top bar's "Help" opens this page with ?visitor=1, on the shared layout of the four
 * top-bar pages (Back, title, lede, stacked cards, footer): chat asks you to log in, and the account-specific
 * "What your agent will share" card is left out. Talk to us shows only Chat when signed out (Email and Call me back
 * need an account, so they appear once you log in).
 * Review change: Talk to us is a list of contact tiles (icon, name, reply time, button) instead of detail rows: three
 * side by side when there is room, else stacked; chat is the primary button. Under the title, a team strip (three
 * support staff as initials, "Real people, here to help", online now and hours) gives the card a human touch. A "Delete your account" card opens the web deletion request (X10),
 * which works without signing in (app stores require a web link for this). The Emergency banner sits at the top, under
 * the title, before search, with a × that hides it until you leave the page (signed in too: on web it moved out of the side column, and the phone now shows it).
 * Review change: each article shows its published date and its author in two columns of their own when the row is
 * wide enough (760px), under the column names Article / Published / Author / Rating (five stars, 1 to 5 filled, then how many rated), or under the description (rating on its own line) when
 * it isn't, and has a View button at the right, greyed out until article pages exist. Search filters all the articles
 * by title, description and author as you type ("Search results", or "No articles match" when none do).
 * Review change: articles use the document icon (as on the pro Help page), not the check. The article list (rows,
 * View dialog, page stepper) now lives in _help-articles.tsx, shared with the pro Help and support (V28).
 * Review change: 15 articles, 5 to a page (2 on the signed-in phone page), with a page stepper (Pagination) at the
 * bottom of the list; page 1 is the popular five. A new search starts back on page 1.
 */

/** Articles, newest first; the first five are the popular ones. Dates, authors and reader ratings (1 to 5 stars, with how
 * many readers rated) are placeholders */
const articles: HelpArticle[] = [
  {
    title: 'How payment holds work',
    description: 'Holds, sign-off and the 30-day holdback',
    published: 'Nov 4, 2026',
    author: 'Dana Whitfield',
    stars: 5,
    ratings: 126,
  },
  {
    title: 'Cancel or reschedule a project',
    description: 'Fees, timing and refunds',
    published: 'Oct 21, 2026',
    author: 'Marco Ibarra',
    stars: 4,
    ratings: 98,
  },
  {
    title: 'Disputes and appeals',
    description: 'AI rulings, appeals and the $250 fee',
    published: 'Oct 9, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 87,
  },
  {
    title: 'Warranty claims',
    description: 'Callbacks to the pro and maker claims',
    published: 'Sep 30, 2026',
    author: 'Priya Raman',
    stars: 5,
    ratings: 64,
  },
  {
    title: 'Your agent and your data',
    description: 'What it knows and how to change it',
    published: 'Sep 12, 2026',
    author: 'Marco Ibarra',
    stars: 5,
    ratings: 152,
  },
  {
    title: 'Book a pro through your agent',
    description: 'Quotes, scheduling and confirmations',
    published: 'Sep 3, 2026',
    author: 'Priya Raman',
    stars: 4,
    ratings: 71,
  },
  {
    title: 'Membership and credits',
    description: 'What Member adds and how credits roll over',
    published: 'Aug 27, 2026',
    author: 'Dana Whitfield',
    stars: 5,
    ratings: 109,
  },
  {
    title: 'Emergency requests',
    description: 'When to use Emergency and what it costs',
    published: 'Aug 20, 2026',
    author: 'Marco Ibarra',
    stars: 5,
    ratings: 58,
  },
  {
    title: 'Your home record',
    description: 'Items, documents and the maintenance plan',
    published: 'Aug 14, 2026',
    author: 'Priya Raman',
    stars: 3,
    ratings: 42,
  },
  {
    title: 'Household and caregiver access',
    description: 'Who can see what, and who can approve projects',
    published: 'Aug 6, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 37,
  },
  {
    title: 'Change orders',
    description: 'Approving extra work in the middle of a project',
    published: 'Jul 30, 2026',
    author: 'Marco Ibarra',
    stars: 3,
    ratings: 29,
  },
  {
    title: 'Receipts and invoices',
    description: 'Where to find them and how to download them',
    published: 'Jul 22, 2026',
    author: 'Priya Raman',
    stars: 4,
    ratings: 51,
  },
  {
    title: 'Rental properties',
    description: 'Tenants, access times and the Portfolio plan',
    published: 'Jul 15, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 33,
  },
  {
    title: 'Rating your pro',
    description: 'How ratings work and when you can leave one',
    published: 'Jul 8, 2026',
    author: 'Marco Ibarra',
    stars: 4,
    ratings: 46,
  },
  {
    title: 'Delete your account',
    description: 'What we keep, what we erase and how long it takes',
    published: 'Jul 1, 2026',
    author: 'Priya Raman',
    stars: 5,
    ratings: 61,
  },
];

/** Support staff shown on Talk to us (invented people), each with a photo AI-generated in Figma (support specialists
 * on headsets). Initials and tone are the fallback when a photo is missing */
const supportTeam: { initials: string; tone: 'info' | 'success' | 'warning'; photo?: string }[] = [
  { initials: 'AR', tone: 'info', photo: alicia },
  { initials: 'JT', tone: 'success', photo: jordan },
  { initials: 'SK', tone: 'warning', photo: sam },
];

export default function HelpAndContactSupport(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  // The Emergency banner's × hides it until you leave the page
  const [emergencyOpen, setEmergencyOpen] = useState(true);

  // Talk to us opens with the people behind it: three support staff (invented, with photos), who they are and
  // that they're online now, so the card feels like reaching a person rather than a form
  const team = (
    <div className={device === 'mobile' ? 'hc-c32-team hc-c32-team--page' : 'hc-c32-team'}>
      <span className="hc-c32-team__faces" aria-hidden>
        {supportTeam.map((p) => (
          <span key={p.initials} className={`hc-c32-team__face hc-c32-team__face--${p.tone}`}>
            {p.photo ? <img src={p.photo} alt="" /> : p.initials}
          </span>
        ))}
      </span>
      <span className="hc-c32-team__text">
        <span className="hc-medium-semibold">Real people, here to help</span>
        <span className="hc-small hc-muted">
          <span className="hc-c32-team__dot" aria-hidden />
          Alicia, Jordan and Sam are online now · Our Phoenix team, 7 AM–9 PM every day
        </span>
      </span>
    </div>
  );

  // Talk to us: one tile per way to reach support (icon, name, reply time, button). Tiles sit side by side when the
  // list is 640px wide or more and there is more than one, else stack as rows.
  const contactOption = (o: { icon: IconName; title: string; meta: string; action: ReactNode }) => (
    <li key={o.title} className="hc-c32-contact">
      <span className="hc-c32-contact__icon" aria-hidden>
        <Icon name={o.icon} size={20} />
      </span>
      <span className="hc-c32-contact__text">
        <span className="hc-medium-semibold">{o.title}</span>
        <span className="hc-small hc-muted">{o.meta}</span>
      </span>
      <span className="hc-c32-contact__action">{o.action}</span>
    </li>
  );
  const contactList = (options: ReactNode[]) => (
    <div className="hc-c32-contacts">
      <ul
        className={options.length > 1 ? 'hc-c32-contacts__list hc-c32-contacts__list--tiles' : 'hc-c32-contacts__list'}
      >
        {options}
      </ul>
    </div>
  );

  // Signed in: chat goes through the agent (C09); email and call-back have no prototype screen yet
  const contact = contactList([
    contactOption({
      icon: 'chat',
      title: 'Chat with support',
      meta: 'Usually replies in 5 minutes',
      action: (
        <Button size="small" onClick={() => flow.go('C09')}>
          Start chat
        </Button>
      ),
    }),
    contactOption({
      icon: 'email',
      title: 'Email us',
      meta: 'Replies within 1 business day',
      action: (
        <Button size="small" variant="secondary" disabled title={NOT_BUILT}>
          Write
        </Button>
      ),
    }),
    contactOption({
      icon: 'phone',
      title: 'Call me back',
      meta: 'Pick a time and we call you',
      action: (
        <Button size="small" variant="secondary" disabled title={NOT_BUILT}>
          Schedule
        </Button>
      ),
    }),
  ]);

  // The article list (rows, View dialog with Was this helpful?, page stepper) is shared with the pro Help and support
  // (_help-articles.tsx). 5 articles to a page (2 on the signed-in phone page, which lists them without a card)
  const help = useHelpArticles({
    articles,
    bodies: helpArticleBodies,
    perPage: device === 'mobile' && params.get('visitor') !== '1' ? 2 : 5,
    columns: device !== 'mobile',
  });
  // Search: typing filters every article by title, description and author, and starts back on page 1
  const search = (placeholder: string) => (
    <Input
      type="search"
      label="Search help"
      hideLabel
      placeholder={placeholder}
      value={help.query}
      onValueChange={help.setQuery}
    />
  );
  const articleHeading = (popular: string) => (
    <h2 className="hc-large-bold">{help.searching ? 'Search results' : popular}</h2>
  );
  const articleRows = () => help.rows;
  const stepper = help.stepper;
  const articleDialog = help.dialog;

  if (params.get('visitor') === '1') {
    return (
      <PublicPage title="Help" lede="Search our help articles, or talk to us.">
        {emergencyOpen && (
          <Banner tone="error" title="Emergency?" onClose={() => setEmergencyOpen(false)}>
            If anyone is in danger, call 911 first. For urgent home problems, log in and use Emergency instead of
            waiting for support.
          </Banner>
        )}
        {search('Search help in English or Spanish')}
        <PublicCard>
          {articleHeading('Popular articles')}
          <div>{articleRows()}</div>
          {stepper}
        </PublicCard>
        <PublicCard>
          <h2 className="hc-large-bold">Talk to us</h2>
          {team}
          {contactList([
            contactOption({
              icon: 'chat',
              title: 'Chat with support',
              meta: 'Log in to start a chat. We usually reply in 5 minutes.',
              action: (
                <Button size="small" onClick={() => flow.go('C02', '?state=signin')}>
                  Log in to chat
                </Button>
              ),
            }),
          ])}
        </PublicCard>
        <PublicCard>
          <h2 className="hc-large-bold">Delete your account</h2>
          <p className="hc-small hc-muted">
            Ask us to delete your HouseCue account and data, even if you can’t sign in.
          </p>
          <Button variant="destructive" className="hc-c32-delete" onClick={() => flow.go('X10')}>
            Request account deletion
          </Button>
        </PublicCard>
        {articleDialog}
      </PublicPage>
    );
  }

  const emergency = emergencyOpen && (
    <Banner tone="error" title="Emergency?" onClose={() => setEmergencyOpen(false)}>
      If anyone is in danger, call 911 first. For urgent home problems, use Emergency instead of waiting for support.
    </Banner>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Help' }} tab="account">
        <Explainer k="help" />
        {emergency}
        {search('Search help')}
        {articleHeading('Popular')}
        {articleRows()}
        {stepper}
        <h2 className="hc-large-bold">Talk to us</h2>
        {team}
        {contact}
        {articleDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="help">
      <div className="hc-web">
        <ExplainedTitle k="help">
          <h1 className="hc-h2">Help</h1>
        </ExplainedTitle>
        {emergency}
        {search('Search help in English or Spanish')}
        <div className="hc-web__cols">
          <Card className="hc-c32-card hc-c32-web__main" padding="large" gap={1}>
            {articleHeading('Popular articles')}
            {articleRows()}
            {stepper}
          </Card>
          <aside className="hc-c32-web__side">
            <Card className="hc-c32-card" padding="large" gap={1}>
              <h2 className="hc-large-bold">Talk to us</h2>
              {team}
              {contact}
            </Card>
            <Card className="hc-c32-card hc-c32-card--gap" padding="large" gap={1}>
              <h2 className="hc-large-bold">What your agent will share</h2>
              <p className="hc-small hc-muted">
                A short summary, the AC repair project with Zephyrline HVAC, the change order and your last 5 messages. You
                won’t have to repeat yourself.
              </p>
            </Card>
          </aside>
        </div>
      </div>
      {articleDialog}
    </WebShell>
  );
}
