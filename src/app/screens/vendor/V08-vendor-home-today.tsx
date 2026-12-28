import { useLiveRequests } from './_pro-live';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { FOLLOW_UPS } from '../../data/quotes';
import { waitingOnPro } from '../../questions/store';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { isQuiet, setItemQuiet, useItemQuiet } from '../homeowner/_quiet';
import { QuietButtons, QuietList, type Quietable } from '../homeowner/_quiet-ui';
import { ProEmergencyCard } from './_pro-emergency';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProSetupCard, useProFrom } from './_pro-signup';
import './V08-vendor-home-today.css';

/** Today's jobs in route order (Figma: HC/Timeline Step on web, HC/Task Row on the phone) */
// Review change: each job opens its page: the job in progress On-site check-in (V13), the estimate visit Visit scheduling (V32)
const JOBS = [
  { time: '9:00 AM', title: 'Water heater repair', meta: '3142 E Example St, Phoenix · leave by 8:35', phoneMeta: '3142 E Example St · leave by 8:35', code: 'V13', query: 'job=water-heater' },
  { time: '1:30 PM', title: 'Estimate visit: repipe', meta: 'Oro Valley · 40 min drive', phoneMeta: 'Oro Valley · 40 min drive', code: 'V32', query: '' },
];

/** New requests (web card) */
const REQUESTS = [
  { id: 'water-heater', title: 'Water heater not heating', description: 'Phoenix 85016 · 11 h left to quote' },
  { id: 'drain', title: 'Slow kitchen drain', description: 'Marana · 2 days left' },
];

/**
 * V08 Vendor home / today — Figma J2 mobile 216:3820, web 216:4981 (B7 masters 211:24521 / 211:24522). P0, the Today
 * tab. The pro's home: Pro Demo signs in here (?from=signin) and the side nav's Today / the logo open it. Review change: a
 * new pro lands here too, after V01, with "Finish setting up" on top (opens the go-live checklist, V07), and an empty Today:
 * zeros, no emergency, route, requests or beta, and a note that it fills in once they go live.
 * Web: "Today · Tue, Nov 18" with the business, tier and plan; four stat tiles; Today's route (timeline); the emergency
 * card ("Burst pipe under a sink", 12 min left, Accept with ETA / Pass); New requests. Signed-in web pages stack their
 * columns, so the emergency card comes first (the note: "Emergency card at top"), then the route, then requests.
 * Phone: two stat tiles, the emergency card, "Today · 2 jobs" with HC/Task Rows. Figma's rows carry a "DIY" tag, the
 * Task Row's homeowner default; left off here, a pro's job isn't DIY.
 * Accept with ETA / Pass answer in place with a banner (the card is shared with V09, _pro-emergency.tsx). Each new
 * request opens V09 Requests with it selected (?request=). "Released this week" shows the Earnings figure, so its tile's meta links to V16.
 * Branches from the note's key states: ?state=no-jobs (empty with tips), ?state=quote-only (background check pending
 * banner, V07's copy), ?state=frozen (account frozen banner, V38's copy, linking V35 Amount owed). Not drawn: Below 60
 * (V36 isn't built), over the daily job limit, offline.
 * Review changes: route jobs open V13 / V32; "See requests that fit the gap" / Fill your day → V45; Messages → V15; the
 * "You're in the Phoenix beta" row → V67 (joined). Figma gives V23 Notification center (under Today) no way in: a "Notifications · 2" button in the web
 * header and a Notifications row on the phone open it.
 * Review change: Needs You, after the emergency card: To Quote (V09), Follow Up (V09 ?tab=followup: quotes about to
 * expire, questions waiting, no answers; data/quotes.ts), To Schedule (V32) and To Invoice (V14), each with a count.
 */
export default function VendorHomeToday(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const state = screenState as string;
  const noJobs = state === 'no-jobs';
  const mobile = device === 'mobile';
  const navigate = useNavigate();
  const notifications = `${screenPath('V23', 'pro')}${keep}`;
  const messages = `${screenPath('V15', 'pro')}${keep}`;
  const routeFill = `${screenPath('V45', 'pro')}${keep}`;
  // Review change: Pro Demo is in the Phoenix beta (V64 cases, V66 credits from October), so Today shows it as joined and opens V67's joined view
  const betaRow = (
    <Link className="hc-pro-row-link" to={`${screenPath('V67', 'pro')}?${from ? `from=${from}&` : ''}state=joined`}>
      <ListRow icon="star" title="You’re in the Phoenix beta" description="$86.75 in fee credits · rate cases or review specs to earn more" />
    </Link>
  );
  // Review change: Needs You: what's waiting on the pro, grouped by the next step, each opening the page to do it on
  const to = (code: string, query = '') => {
    const q = [from ? `from=${from}` : '', query].filter(Boolean).join('&');
    return `${screenPath(code, 'pro')}${q ? `?${q}` : ''}`;
  };
  const expiring = FOLLOW_UPS.filter((f) => f.reason === 'Expires tomorrow').length;
  // With what homeowners asked on your quotes (questions/store.ts)
  // Review change: and the requests homeowners sent this visit, and quotes they said are behind (_pro-live.ts)
  const live = useLiveRequests();
  const fresh = live.filter((r) => r.state === 'new');
  const behind = live.filter((r) => r.behind).length;
  const asked = waitingOnPro().filter((w) => !fresh.some((r) => r.ref === w.ref)).length;
  const questions = FOLLOW_UPS.filter((f) => f.reason === 'Question waiting').length + asked;
  const quiet = FOLLOW_UPS.length + asked - expiring - questions;
  const toQuote = [...fresh.map((r) => r.p.title), 'Burst pipe (emergency)', 'water heater', 'slow kitchen drain'];
  const needs: { icon: IconName; label: string; count: number; detail: string; to: string }[] = noJobs
    ? [{ icon: 'edit', label: 'To Quote', count: 1, detail: 'Slow kitchen drain · 2 days left', to: to('V09') }]
    : [
        { icon: 'edit', label: 'To Quote', count: toQuote.length, detail: `${toQuote.slice(0, 2).join(', ')} and ${toQuote.length - 2} more`, to: to('V09') },
        {
          icon: 'notification',
          label: 'Follow Up',
          count: FOLLOW_UPS.length + asked + behind,
          detail: [behind && `${behind} asked to improve`, expiring && `${expiring} expires tomorrow`, questions && `${questions} ${questions === 1 ? 'question' : 'questions'} waiting`, quiet && `${quiet} with no answer`].filter(Boolean).join(' · '),
          to: to('V09', 'tab=followup'),
        },
        { icon: 'calendar', label: 'To Schedule', count: 1, detail: 'Shower valve replacement · you won it, pick a visit time', to: to('V32') },
        { icon: 'dollar-sign', label: 'To Invoice', count: 1, detail: 'Water heater repair · after today’s 9:00 AM visit', to: to('V14', 'job=water-heater') },
      ];
  // Review change (Snooze and Ignore): each has a clock and an ×; its id has its count, so it comes back when there's more
  const itemQuiet = useItemQuiet();
  const quietOf = (n: (typeof needs)[number]): Quietable => {
    const id = `pro:${n.label}:${n.count}`;
    return { id, text: `${n.label}: ${n.count}`, leave: 'Nothing is answered or sent; it’s all still on its page.', now: itemQuiet[id], set: (q) => setItemQuiet(id, q) };
  };
  const asking = needs.filter((n) => !isQuiet(quietOf(n).now));
  const needsList = (
    <>
    {asking.length === 0 ? <p className="hc-medium hc-muted">Nothing needs you right now.</p> :
    <ul className="hc-v08-needs" aria-label="Needs you">
      {asking.map((n) => (
        <li key={n.label} className="hc-v08-needs__item">
          <Link className="hc-v08-needs__row hc-focus-ring" to={n.to}>
            <Icon name={n.icon} size={20} />
            <span className="hc-v08-needs__text">
              <span className="hc-medium-semibold">{n.label}</span>
              <span className="hc-small hc-muted">{n.detail}</span>
            </span>
            <span className="hc-v08-needs__count" aria-label={`${n.count} ${n.count === 1 ? 'item' : 'items'}`}>
              {n.count}
            </span>
          </Link>
          <QuietButtons item={quietOf(n)} icons />
        </li>
      ))}
    </ul>}
    <QuietList items={needs.map(quietOf)} />
    </>
  );
  const jobTo = (j: (typeof JOBS)[number]) => {
    const q = [from ? `from=${from}` : '', j.query].filter(Boolean).join('&');
    return `${screenPath(j.code, 'pro')}${q ? `?${q}` : ''}`;
  };

  const earnings = (
    <Link className="hc-v08-link hc-focus-ring" to={`${screenPath('V16', 'pro')}${keep}`}>
      Next payout Fri
    </Link>
  );

  const branch =
    state === 'quote-only' ? (
      <Banner tone="warning" title="Approved to quote. Booking after verification.">
        Your background check is in progress. You can receive requests and send quotes; homeowners can book you once it clears.
      </Banner>
    ) : state === 'frozen' ? (
      <Banner tone="error" title="Account frozen: $120 owed">
        A clawback wasn’t paid within 3 business days. No new requests, and payouts are held until it’s{' '}
        <Link className="hc-v08-link hc-focus-ring" to={`${screenPath('V35', 'pro')}${keep}`}>
          paid in full
        </Link>
        .
      </Banner>
    ) : null;

  // The emergency request, with its countdown (shared with V09); none while frozen or on a day with no requests
  const emergency = state === 'frozen' || noJobs ? null : <ProEmergencyCard />;

  const empty = (
    <StateBlock
      title="No jobs today"
      body="Quote on new requests to fill your week. Turning on emergency calls and adding photos to your profile help you get picked."
    />
  );

  /* ---------------- New pro, still setting up: an empty Today (review change) ---------------- */
  if (inProSetup()) {
    const notLive = (
      <StateBlock
        title="Nothing here yet"
        body="Once you go live, new requests, today’s route and your earnings show up here. Finish setting up to get there."
      />
    );
    if (mobile) {
      return (
        <ProAppMobilePage active="today" appTitle="Today">
          <h1 className="hc-visually-hidden">Today</h1>
          <ProSetupCard />
          <Link className="hc-pro-row-link" to={notifications}>
            <ListRow icon="notification" title="Notifications" description="Nothing new" />
          </Link>
          <div className="hc-v08-stats">
            <StatTile label="New requests" value="0" />
            <StatTile label="Released this week" value="$0" />
          </div>
          {notLive}
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        active="today"
        title="Today · Tue, Nov 18"
        subtitle="Setting up · not live yet"
        breadcrumb={<ConsoleBreadcrumb parent="Today" current={null} />}
        actions={
          <Button variant="secondary" onClick={() => navigate(notifications)}>
            Notifications
          </Button>
        }
      >
        <ProSetupCard />
        <div className="hc-v08-stats hc-v08-stats--web">
          <StatTile label="New requests" value="0" meta="Open once you go live" />
          <StatTile label="Jobs today" value="0" meta="Nothing booked" />
          <StatTile label="Released this week" value="$0" meta="No payouts yet" />
          <StatTile label="Held (10%, 30 days)" value="$0" meta="Nothing held" />
        </div>
        {notLive}
      </ProAppWebPage>
    );
  }

  if (mobile) {
    return (
      <ProAppMobilePage active="today" appTitle="Today">
        <h1 className="hc-visually-hidden">Today</h1>
        {branch}
        <Link className="hc-pro-row-link" to={notifications}>
          <ListRow icon="notification" title="Notifications" description="2 unread" />
        </Link>
        <Link className="hc-pro-row-link" to={messages}>
          <ListRow icon="chat" title="Messages" description="1 unread" />
        </Link>
        {betaRow}
        <div className="hc-v08-stats">
          <StatTile label="New requests" value={state === 'frozen' ? '0' : noJobs ? '1' : String(toQuote.length)} />
          <StatTile label="Released this week" value="$1,240" />
        </div>
        {emergency}
        {state !== 'frozen' && (
          <>
            <p className="hc-medium-semibold">Needs you</p>
            {needsList}
          </>
        )}
        {noJobs ? (
          empty
        ) : (
          <>
            <p className="hc-medium-semibold">Today · 2 jobs</p>
            <div className="hc-v08-jobs">
              {JOBS.map((j) => (
                <TaskRow key={j.time} title={`${j.time} · ${j.title}`} meta={j.phoneMeta} to={jobTo(j)} />
              ))}
            </div>
            <Link className="hc-pro-row-link" to={routeFill}>
              <ListRow icon="schedule" title="Fill your day" description="2 open requests fit the 11 am–1 pm gap" />
            </Link>
          </>
        )}
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="today"
      title="Today · Tue, Nov 18"
      subtitle="Copperwick Pipe Co. · Approved tier · Free plan"
      breadcrumb={<ConsoleBreadcrumb parent="Today" current={null} />}
      actions={
        <>
          <Button variant="secondary" onClick={() => navigate(messages)}>
            Messages · 1
          </Button>
          <Button variant="secondary" onClick={() => navigate(notifications)}>
            Notifications · 2
          </Button>
        </>
      }
    >
      {branch}
      <div className="hc-v08-stats hc-v08-stats--web">
        <StatTile label="New requests" value={state === 'frozen' ? '0' : noJobs ? '1' : String(toQuote.length)} meta={state === 'frozen' || noJobs ? 'No emergencies' : '1 emergency'} />
        <StatTile label="Jobs today" value={noJobs ? '0' : '2'} meta={noJobs ? 'Nothing booked' : 'First at 9:00 AM'} />
        <StatTile label="Released this week" value="$1,240" meta={earnings} />
        <StatTile label="Held (10%, 30 days)" value="$310" meta="Releases from Dec 4" />
      </div>
      {emergency}
      {state !== 'frozen' && <ProCard title="Needs You">{needsList}</ProCard>}
      {noJobs ? (
        empty
      ) : (
        <ProCard title="Today’s route">
          <ol className="hc-v08-route">
            {JOBS.map((j, i) => (
              <TimelineStep
                key={j.time}
                state={i === 0 ? 'current' : 'upcoming'}
                title={
                  <Link className="hc-v08-link hc-focus-ring" to={jobTo(j)}>
                    {j.time} · {j.title}
                  </Link>
                }
                meta={j.meta}
              />
            ))}
          </ol>
          <p className="hc-small">
            Free from 11 am to 1 pm.{' '}
            <Link className="hc-v08-link hc-focus-ring" to={routeFill}>
              See requests that fit the gap
            </Link>
          </p>
        </ProCard>
      )}
      {betaRow}
      {state !== 'frozen' && (
        <ProCard title="New requests">
          {[...fresh.map((r) => ({ id: r.id, title: r.p.title, description: `${r.area} · quote due ${r.p.quotesDue ?? 'soon'}` })), ...(noJobs ? REQUESTS.slice(1) : REQUESTS)].map((r) => (
            <Link key={r.id} className="hc-pro-row-link" to={`${screenPath('V09', 'pro')}?${from ? `from=${from}&` : ''}request=${r.id}`}>
              <ListRow title={r.title} description={r.description} />
            </Link>
          ))}
        </ProCard>
      )}
    </ProAppWebPage>
  );
}
