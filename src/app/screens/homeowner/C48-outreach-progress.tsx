import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { DisclosureNote } from '../../../components/DisclosureNote/DisclosureNote';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { isNewJob, jobTrail, prosForTask, type Outreach } from './_finding-pros';
import { ProChatDialog } from './_pro-chat';
import './C48-outreach-progress.css';

const MORE_MS = 2000;

/** Review change: 5 stars filled to the rating (e.g. 4.6 → 92% of the row), with the number and review count */
function CustomerRating({ rating }: { rating: Outreach['rating'] }) {
  return (
    <span className="hc-c48-rating" aria-label={`Customer rating ${rating.stars} out of 5, ${rating.count} ${rating.source === 'HouseCue' ? 'HouseCue' : 'public'} reviews`}>
      <span className="hc-c48-rating__stars" aria-hidden>
        <span className="hc-c48-rating__empty">★★★★★</span>
        <span className="hc-c48-rating__fill" style={{ width: `${(rating.stars / 5) * 100}%` }}>
          ★★★★★
        </span>
      </span>
      <span className="hc-medium-semibold" aria-hidden>
        {rating.stars.toFixed(1)}
      </span>
      <span className="hc-small hc-muted" aria-hidden>
        {rating.count} {rating.source === 'HouseCue' ? 'HouseCue reviews' : 'public reviews'}
      </span>
    </span>
  );
}

const money = (n: number) => `$${n}`;

const tones: Record<Outreach['status'], StatusTone> = {
  Quoted: 'success',
  Viewed: 'info',
  'No reply': 'neutral',
};

/**
 * C48 Outreach progress — Figma mobile 216:18793, web 216:20099 (J1 Request quotes step 3).
 * States: "No quotes" (B3 242:12387 / 242:12559, J1 "Branch: No quotes" 231:24362) via ?state=no-quotes or ?state=empty;
 * "Disclosure seen (info icon)" (207:5096) after dismissing the note.
 * J1 "Branch: No vendor accepts (widen)" (231:26599) is an unchanged instance of this screen (default state).
 */
export default function OutreachProgress(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  // Review change: from a Plan task (?task=<id>) the pros are for that task's trade and the job is named after it
  const taskId = params.get('task');
  const { outreach, morePros, job } = prosForTask(taskId);
  const fromJobs = isNewJob(params) || !!taskId;
  const jt = jobTrail(taskId, params);
  const carry = fromJobs ? `${jt.search}&` : '';
  const [noteOpen, setNoteOpen] = useState(true);
  // Review change: Message on a pro card opens the chat with that pro in a modal here (was: their page with the chat open)
  const [chatPro, setChatPro] = useState<Outreach | null>(null);
  const chatDialog = chatPro && <ProChatDialog key={chatPro.id} pro={chatPro} onClose={() => setChatPro(null)} />;
  // Review change: Get more quotes: searching (the button spins), then the two more pros join the list, ranked
  const [more, setMore] = useState<'idle' | 'searching' | 'done'>('idle');
  useEffect(() => {
    if (more !== 'searching') return;
    const t = window.setTimeout(() => setMore('done'), MORE_MS);
    return () => window.clearTimeout(t);
  }, [more]);
  const all = more === 'done' ? [...outreach, ...morePros] : outreach;
  const quoted = all.filter((o) => o.quote).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  const pros = [...quoted, ...all.filter((o) => !o.quote)];
  const prices = quoted.map((o) => o.quote!.price).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
  const lowest = prices[0];
  const vsMedian = (p: number) => {
    const pct = Math.round(((p - median) / median) * 100);
    return pct === 0 ? 'At the median of your quotes' : `${Math.abs(pct)}% ${pct < 0 ? 'below' : 'above'} the median of your quotes`;
  };
  const countLine = `${quoted.length} of ${all.length} quotes in`;
  const state = screenState as string;
  const noQuotes = state === 'no-quotes' || state === 'empty';

  const noQuotesBanner = noQuotes && (
    <Banner tone="warning" title="No quotes came in">
      No pros quoted within the 24-hour window. Your agent can widen to more pros and a wider area, or try again later with
      different preferences.
    </Banner>
  );

  const infoButton = !noteOpen && <DisclosureNote variant="info-icon" onOpen={() => setNoteOpen(true)} />;
  const note = noteOpen && <DisclosureNote onDismiss={() => setNoteOpen(false)} onLearnMore={() => flow.go('C41')} />;

  // Review change: quoted pros first, ranked best to worst (the data's order: trust, price and rating, your Balanced
  // setting), then the pros still waiting on, unranked
  const cancelButton = (
    // From the New job page it goes back to where the job started (a task, Plan or My jobs); in the Request quotes journey to Home, as before
    <Button variant="secondary" onClick={() => (taskId ? flow.go('C12', `?${jt.search}`) : flow.go(params.get('from') === 'plan' ? 'C11' : fromJobs ? 'C40' : 'C08'))}>
      Cancel request
    </Button>
  );
  const moreButton = (
    <Button loading={more === 'searching'} disabled={more === 'done'} onClick={() => setMore('searching')}>
      {more === 'done' ? 'Every pro nearby has been asked' : 'Get more quotes'}
    </Button>
  );
  const moreBanner = more === 'done' && (
    <Banner tone="success" title="2 more quotes added">
      Your agent widened the search and found 2 more pros. They’re ranked with the others below.
    </Banner>
  );
  const bottomButtons = (
    <div className="hc-c48-bottom">
      {cancelButton}
      {moreButton}
    </div>
  );
  let rank = 0;
  const rows = (
    <ol className="hc-c48-list">
      {pros.map((o) => {
        const place = o.quote ? ++rank : 0;
        return (
        <li key={o.id} className={`hc-c48-pro${place === 1 ? ' hc-c48-pro--best' : ''}`} aria-labelledby={`hc-c48-pro-${o.id}`}>
          {place > 0 && (
            <div className="hc-c48-pro__rank">
              <span className="hc-c48-pro__place" aria-label={`Ranked ${place} of ${prices.length}`}>
                {place}
              </span>
              <span className="hc-small">{o.why}</span>
            </div>
          )}
          <div className="hc-c48-pro__head">
            <span className="hc-c48-pro__icon" aria-hidden>
              <Icon name={o.icon} size={20} />
            </span>
            <div className="hc-c48-pro__name">
              <h3 id={`hc-c48-pro-${o.id}`} className="hc-medium-semibold">
                {o.name}
              </h3>
              <p className="hc-small hc-muted">{o.meta}</p>
            </div>
            {o.added && <StatusPill label="New" tone="info" />}
            <StatusPill label={o.status} tone={tones[o.status]} />
          </div>
          {o.quote ? (
            <div className="hc-c48-pro__quote">
              <div className="hc-c48-pro__price">
                <span className="hc-h3">{money(o.quote.price)}</span>
                {o.quote.price === lowest && <StatusPill label="Lowest" tone="success" />}
              </div>
              <p className="hc-small hc-muted">{vsMedian(o.quote.price)}</p>
              <dl className="hc-c48-pro__facts">
                <div>
                  <dt className="hc-small hc-muted">Earliest visit</dt>
                  <dd className="hc-small">{o.quote.earliest}</dd>
                </div>
                <div>
                  <dt className="hc-small hc-muted">Covers</dt>
                  <dd className="hc-small">{o.quote.covers}</dd>
                </div>
              </dl>
            </div>
          ) : (
            o.next && <p className="hc-small hc-c48-pro__next">{o.next}</p>
          )}
          <CustomerRating rating={o.rating} />
          <div className="hc-c48-pro__trust">
            {o.trust && (o.checkPending ? <StatusPill label={o.trust} tone="warning" /> : <span className="hc-small">{o.trust}</span>)}
            {o.reviews && <span className="hc-small hc-muted">{o.reviews}</span>}
          </div>
          {/* Review change: no View quote button (it opened Compare quotes, C14); the quote is already in the card. Show profile (was Message) opens the pro's page: their quote and a chat (C74).
              Review change: Message opens the chat with this pro in a modal on this page, and Choose (quoted pros only, not
              while their check is pending, as on the pro's page) goes straight to Estimate visits with this pro */}
          <div className="hc-c48-pro__actions">
            <Button size="small" variant="secondary" onClick={() => flow.go('C74', `?${carry}pro=${o.id}`)}>
              Show profile
            </Button>
            <Button size="small" variant="secondary" onClick={() => setChatPro(o)}>
              Message
            </Button>
            {o.quote && (
              <Button size="small" disabled={o.checkPending} onClick={() => flow.go('C49', `?${carry}pro=${o.id}`)}>
                Choose
              </Button>
            )}
          </div>
        </li>
        );
      })}
    </ol>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Finding pros' }}
      >
        <div className="hc-c48-mobile">
          {noQuotesBanner}
          <div className="hc-c48-heading">
            <h2 className="hc-large-bold">{job} · {countLine}</h2>
            {infoButton}
          </div>
          <p className="hc-small hc-muted">Started 9:14 AM · quotes due by 9:14 AM tomorrow</p>
          <p className="hc-small hc-muted">Quotes ranked best to worst by trust, price and rating, using your Balanced setting.</p>
          {moreBanner}
          {rows}
          {note}
          {/* Review change: no Show quotes now bottom bar; Get more quotes and Cancel request at the end of the list */}
          {bottomButtons}
        </div>
        {chatDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={jt.nav}>
      <div className="hc-c48-web">
        <header className="hc-c48-web__head">
          {/* Review change: reached from the New job page (?from=jobs) the breadcrumb follows that path:
              My jobs / New job / Finding pros (otherwise the automatic Jobs / <title>) */}
          {fromJobs && (
            <ConsoleBreadcrumb
              parent={jt.parent}
              parentTo={jt.parentTo}
              trail={jt.trail}
              current="Finding pros"
            />
          )}
          {/* Review change: "Finding pros" (was Finding pros for AC repair) */}
          <h1 className="hc-h2">Finding pros</h1>
          <p className="hc-medium hc-muted">{taskId && `${job} · `}{countLine} · started 9:14 AM · quotes due by 9:14 AM tomorrow (24-hour window)</p>
        </header>
        {noQuotesBanner}
        <div className="hc-c48-web__cols">
          <div className="hc-c48-web__main">
            {/* Review change: each pro contacted is its own card (was one card with a row per pro) */}
            <section className="hc-c48-pros" aria-label="Pros contacted">
              <div className="hc-c48-heading">
                <h2 className="hc-large-bold">Pros contacted</h2>
                {infoButton}
              </div>
              <p className="hc-small hc-muted hc-c48-ranked">Quotes ranked best to worst by trust, price and rating, using your Balanced setting.</p>
              {moreBanner}
              {rows}
            </section>
            {note}
          </div>
          <aside className="hc-c48-web__side">
            {/* Review change: no Show quotes now / Message a pro buttons (each pro card has Show profile); only
                Cancel request stays, at the bottom */}
            <Banner title="If fewer than 5 quote">
              I’ll widen the search once (more pros, a wider area), then show you what I have and why.
            </Banner>
            {bottomButtons}
          </aside>
        </div>
      </div>
      {chatDialog}
    </WebShell>
  );
}
