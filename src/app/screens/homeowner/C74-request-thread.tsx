import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TabBar } from '../../../components/TabBar/TabBar';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { homeownerPaths } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { findPro, isNewJob, jobTrail, morePros, outreach, type Outreach } from './_finding-pros';
import { byEmail, ProChatDialog, SAGUARO } from './_pro-chat';
// Work photos: Unsplash (Unsplash License), cropped to 600×400; photo ids _7huNth8Y2s, 4VCm8l6wLQY, fSLI8RdCdyk,
// L23Drc99Cyk, mM0vW68NY0g, iS5GDeLDk0E (unsplash.com/photos/<id>)
import workCondenser from './assets/work-condenser.jpg';
import workDucts from './assets/work-ducts.jpg';
import workHeatPump from './assets/work-heat-pump.jpg';
import workMinisplit from './assets/work-minisplit.jpg';
import workRooftop from './assets/work-rooftop.jpg';
import workThermostat from './assets/work-thermostat.jpg';
import { Card } from '../../../components/Card/Card';
import './C74-request-thread.css';

/** Review change: a made-up logo for each pro (their initials on a coloured tile), 48px; it was a 72px Logo placeholder */
// Each pro gets the next colour in the list, so neighbours differ (no red: it reads as an error)
const LOGO_TONES = ['info', 'success', 'yellow', 'link', 'warning'] as const;
const allPros = [...outreach, ...morePros];
function ProLogo({ pro }: { pro: Outreach }) {
  const words = pro.name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean);
  const initials = (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase();
  const tone = LOGO_TONES[Math.max(0, allPros.findIndex((o) => o.id === pro.id), Number(pro.id.split('-').pop()) - 1 || 0) % LOGO_TONES.length];
  return (
    <span className={`hc-c74-logo hc-c74-logo--${tone}`} role="img" aria-label={`${pro.name} logo`}>
      {initials}
    </span>
  );
}

/** Review change: work photos (real Unsplash photos standing in for each pro's jobs); each pro shows three, picked by their place in the list */
const WORK = [
  { src: workCondenser, alt: 'An outdoor AC condenser against a teal wall', caption: 'New condenser · Oct 2026' },
  { src: workHeatPump, alt: 'A new heat pump beside a brick house', caption: 'Heat pump install · Sep 2026' },
  { src: workThermostat, alt: 'A white thermostat on a wall', caption: 'Thermostat install · Aug 2026' },
  { src: workDucts, alt: 'Flexible ducts run along a ceiling', caption: 'Duct replacement · Jul 2026' },
  { src: workMinisplit, alt: 'An indoor mini split mounted on a wall', caption: 'Mini split · Jun 2026' },
  { src: workRooftop, alt: 'Technicians servicing rooftop AC units', caption: 'Rooftop unit service · May 2026' },
];
function pastWork(pro: Outreach) {
  const start = Math.max(0, [...outreach, ...morePros].findIndex((o) => o.id === pro.id));
  return [0, 1, 2].map((k) => WORK[(start + k * 2) % WORK.length]);
}

type Review = { title: string; meta: string };

/** Invented reviews per pro (Zephyrline's are the Figma ones from Vendor profile, C15) */
const proReviews: Record<string, Review[]> = {
  zephyrline: [
    { title: 'Fast, tidy and explained everything', meta: '★★★★★ · AC tune-up · Oct 2026' },
    { title: 'Fair price, came the same day', meta: '★★★★★ · AC repair · Sep 2026' },
    { title: 'Good work, arrived 20 minutes late', meta: '★★★★ · Duct cleaning · Aug 2026' },
  ],
  'saguaro-air': [
    { title: 'Replaced the capacitor in under an hour', meta: '★★★★★ · AC repair · Oct 2026' },
    { title: 'Good price, a day later than I hoped', meta: '★★★★ · AC repair · Sep 2026' },
    { title: 'Friendly and on time', meta: '★★★★★ · Furnace tune-up · Jan 2026' },
  ],
  'desert-peak': [
    { title: 'Knew their stuff, on the pricey side', meta: '★★★★ · Public review · Sep 2026' },
    { title: 'Fixed our heat pump fast', meta: '★★★★★ · Public review · Jul 2026' },
  ],
  'mesa-comfort': [
    { title: 'Clean install, good follow-up', meta: '★★★★★ · Thermostat install · Aug 2026' },
    { title: 'Took two visits to fix', meta: '★★★ · AC repair · Jun 2026' },
  ],
  bluequail: [{ title: 'Reliable, hard to reach by phone', meta: '★★★★ · Public review · May 2026' }],
  'copper-state': [
    { title: 'Explained the warranty clearly', meta: '★★★★★ · AC repair · Oct 2026' },
    { title: 'Showed up early, fair price', meta: '★★★★★ · AC tune-up · Sep 2026' },
  ],
  ocotillo: [
    { title: 'Came the next morning', meta: '★★★★ · Public review · Oct 2026' },
    { title: 'Long drive, charged a trip fee', meta: '★★★ · Public review · Aug 2026' },
  ],
};

/**
 * Review change: what Vendor profile (C15) shows, worked out for this pro from their Finding pros card: trust score,
 * the checks (License, Insurance, Background check, Complaints, Responds), reviews and your history with them
 */
function proProfile(pro: Outreach) {
  const onHouseCue = !byEmail(pro);
  const details = [
    { label: 'License', value: 'Arizona contractor license · verified' },
    { label: 'Insurance', value: pro.trust?.includes('Insured') ? 'General liability · verified' : 'Not on file yet' },
    {
      label: 'Background check',
      value: pro.checkPending ? 'Pending' : onHouseCue ? 'Passed' : 'Not checked (not on HouseCue)',
    },
    { label: 'Complaints', value: 'None on record' },
    {
      label: 'Responds',
      value: pro.status === 'No reply' ? 'No reply yet' : onHouseCue ? 'Usually within 2 hours' : 'By email, usually the same day',
    },
  ];
  return {
    onHouseCue,
    trust: pro.trust?.match(/^Trust (\d+)/)?.[1],
    details,
    reviews: proReviews[pro.id] ?? [],
    history: pro.id === 'zephyrline' ? { title: 'AC tune-up', meta: 'Mar 12, 2025 · $149 · you rated 5 stars' } : undefined,
  };
}

/** C74 Request thread (homeowner) — Figma mobile 216:18941, web 216:20307 (J1 Request quotes step 4) */
export default function RequestThread(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  // Review change: from a Plan task (?task=<id>) the pro is one of that task's pros, and the path goes through the task
  const taskId = params.get('task');
  const fromJobs = isNewJob(params) || !!taskId;
  const jt = jobTrail(taskId, params);
  const carry = fromJobs ? `${jt.search}&` : '';
  const pro = findPro(params.get('pro'), taskId) ?? findPro(SAGUARO)!;
  const VENDOR = pro.name;
  const [phoneShared, setPhoneShared] = useState(false);
  // Review change: Message opens the chat in a modal (ProChatDialog, shared with Finding pros); it was at the end of the page
  const [chatOpen, setChatOpen] = useState(false);

  /* ---------- Review change: the pro's page shows their whole profile (as on Vendor profile, C15), for this pro ---------- */
  const profile = proProfile(pro);
  const openChat = () => setChatOpen(true);
  const chatDialog = chatOpen && <ProChatDialog key={pro.id} pro={pro} onClose={() => setChatOpen(false)} />;

  const pendingBanner = pro.checkPending && (
    <Banner tone="warning" title="Vendor verification in progress">
      This pro’s background check is still running. You can compare and message them; booking unlocks once it clears.
    </Banner>
  );

  // Profile card: logo, pills and rating, their quote, the checks (License … Responds), then Choose and Message at the
  // bottom. Choose waits for a pending background check; a pro who hasn't quoted has only Message.
  const profileCard = (
    <Card className="hc-c74-profile" padding="large" gap={4} aria-label={`${VENDOR} profile`}>
      <div className="hc-c74-profile__head">
        <ProLogo pro={pro} />
        <div className="hc-c74-profile__summary">
          <div className="hc-c74-pills">
            {profile.trust && <StatusPill label={`Trust ${profile.trust}`} tone="info" />}
            {pro.place === 1 && <StatusPill label="Top performer" tone="info" />}
            {!profile.onHouseCue && <StatusPill label="Not on HouseCue" tone="neutral" />}
            <span className="hc-small hc-muted">{pro.trade ?? 'HVAC'} · Phoenix</span>
          </div>
          <p className="hc-small hc-muted">
            ★ {pro.rating.stars.toFixed(1)} · {pro.rating.count} {pro.rating.source === 'HouseCue' ? 'HouseCue reviews' : 'public reviews'}
            {pro.reviews && pro.reviews !== 'Not on HouseCue' && ` · ${pro.reviews}`}
          </p>
        </div>
      </div>
      <div className="hc-c74-quote">
        <h2 className="hc-medium-semibold">Their quote</h2>
        {pro.quote ? (
          <>
            <p className="hc-h3">${pro.quote.price}</p>
            <p className="hc-small">
              Earliest visit {pro.quote.earliest} · {pro.quote.covers}
            </p>
          </>
        ) : (
          <p className="hc-small">{pro.next?.includes('No quote yet') ? pro.next : `No quote yet. ${pro.next ?? ''}`}</p>
        )}
      </div>
      <div>
        {profile.details.map((d) => (
          <DetailRow key={d.label} label={d.label} value={d.value} />
        ))}
      </div>
      <div className={`hc-c74-profile__actions${pro.quote ? '' : ' hc-c74-profile__actions--one'}`}>
        {/* Review change: Choose opens Estimate visits (C49) and passes the path on (?from=jobs, ?pro) for its breadcrumb */}
        {pro.quote && (
          <Button onClick={() => flow.go('C49', `?${carry}pro=${pro.id}`)} disabled={pro.checkPending}>
            Choose
          </Button>
        )}
        <Button variant="secondary" onClick={openChat}>
          Message
        </Button>
      </div>
    </Card>
  );

  const reviewsCard = (
    <Card padding="large" gap={4}>
      <h2 className="hc-large-bold">
        Reviews · ★ {pro.rating.stars.toFixed(1)} ({pro.rating.count}
        {pro.rating.source === 'public' ? ' public' : ''})
      </h2>
      {profile.reviews.map((r) => (
        <ListRow key={r.title} title={r.title} description={r.meta} />
      ))}
    </Card>
  );
  // Review change: the work photos are all AC jobs, so pros from other trades (a Plan task's pros) don't show them
  const pastWorkCard = pro.trade ? null : (
    <Card padding="large" gap={4}>
      <h2 className="hc-large-bold">Past work</h2>
      {/* Review change: made-up work photos with captions (were three grey Photo placeholders) */}
      <ul className="hc-c74-photos">
        {pastWork(pro).map((w) => (
          <li key={w.caption} className="hc-c74-photo">
            <img src={w.src} alt={w.alt} />
            <span className="hc-small hc-muted">{w.caption}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
  const historyCard = (
    <Card padding="large" gap={4}>
      <h2 className="hc-large-bold">Your history with this pro</h2>
      {profile.history ? (
        <ListRow title={profile.history.title} description={profile.history.meta} />
      ) : (
        <p className="hc-small hc-muted">No projects with this pro yet.</p>
      )}
    </Card>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: VENDOR }}
        bottom={<TabBar role="homeowner" active="jobs" paths={homeownerPaths} />}
      >
        {/* Review change: the whole profile (their quote in it); Message opens the chat in a bottom sheet */}
        {pendingBanner}
        {profileCard}
        {reviewsCard}
        {pastWorkCard}
        {historyCard}
        {chatDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={jt.nav}>
      <div className="hc-web">
        <div className="hc-c74-web__title">
          {/* Review change: opened from a pro's Message button on Finding pros, the breadcrumb goes back through it:
              My jobs / New job / Finding pros / <pro> from the New job page (?from=jobs), otherwise
              Jobs / Finding pros / <pro> (was the automatic Jobs / <pro>) */}
          {fromJobs ? (
            <ConsoleBreadcrumb
              parent={jt.parent}
              parentTo={jt.parentTo}
              trail={[...jt.trail, { label: 'Finding pros', to: `${screenPath('C48')}?${jt.search}` }]}
              current={VENDOR}
            />
          ) : (
            <ConsoleBreadcrumb
              parent="Quotes"
              parentTo={`${screenPath('C40')}?view=quotes`}
              trail={[{ label: 'Finding pros', to: screenPath('C48') }]}
              current={VENDOR}
            />
          )}
          <header className="hc-c74-web__head">
            <h1 className="hc-h2">{VENDOR}</h1>
            <Button variant="secondary" onClick={() => setPhoneShared((s) => !s)}>
              {phoneShared ? 'Phone number shared' : 'Share my phone number'}
            </Button>
          </header>
        </div>
        {/* Review change: the whole profile, as on Vendor profile (C15): the profile card with their quote at the top,
            then Reviews, Past work and Your history; Message opens the chat in a dialog. It was a quote card and the chat */}
        {pendingBanner}
        {profileCard}
        {reviewsCard}
        {pastWorkCard}
        {historyCard}
      </div>
      {chatDialog}
    </WebShell>
  );
}
