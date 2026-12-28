import { useEffect, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { listJoin } from '../../format';
import { useNewUser } from '../../prototype/newUser';
import type { Question } from '../../questions/store';
import { Flyout } from '../../shells/Flyout';
import { FavoriteButton } from './_find-pro-views';
import { GoogleLine, HomeownerScore, ProReviews, ReviewThemes } from './_pro-reputation';
import { jobsDoneBy, proDetails, projectMoney as money, type Project, type ProjectQuote } from './_project-data';
import { checksFor, ContactFields, Field, initials, TrustRow, whenRank } from './_project-parts';
import type { RecommendedPro } from './_project-state';
import { adviceFor } from './_quote-advice';
import { FeedbackLine, type FeedbackOn } from './_agent-feedback';
import { TakeBody, takeOn } from './_agent-take';
import { VendorAnswers } from './_quote-questions';
import { factsLine, ProTags, quoteWord } from './_quote-vendors';
import { factorsOf, placeOn } from '../../standing/rank';
import { PlaceTag } from '../../standing/parts';
import { ToldThem } from './_vendor-feedback';
import { vendorFacts, type VendorInfo } from './_vendor-picker';
import './_quote-page.css';

/**
 * Review change (quote page): a pro's profile, or their quote in full, in a flyout over the quote's page (shells/Flyout.tsx).
 * The arrows go through the pros who were asked, or the quotes that are in. The profile leads to the quote and back. It's
 * for deciding, the company first (about and how to reach them, what HouseCue checked), then what homeowners said and what
 * reviews come down to; View Full Profile (C15) has the rest.
 */

/* ---------- what a quote says, in words (also Compare's cards and table) ---------- */

/** Everything else that's in and still open, to say how a quote compares */
export const liveQuotes = (p: Project) => p.quotes.filter((q) => q.price && q.status !== 'waiting' && q.status !== 'declined');

export function priceNote(q: ProjectQuote, all: ProjectQuote[]): string {
  const prices = all.map((x) => x.price!);
  const low = Math.min(...prices);
  if (all.length < 2 || !all.includes(q)) return '';
  if (q.price === low) return prices.filter((x) => x === low).length > 1 ? 'Tied for the lowest' : `Lowest of ${all.length}`;
  return `${money(q.price! - low)} more than the lowest`;
}
export function rangeNote(p: Project, q: ProjectQuote): string {
  const [low, high] = adviceFor(p.title, p.description).range;
  const range = `${money(low)}–${money(high)}`;
  return q.price! < low ? `Below the usual ${range} near you` : q.price! > high ? `Above the usual ${range} near you` : `In the usual ${range} near you`;
}
export const allChecked = (q: ProjectQuote) => q.trust.license && q.trust.insurance && q.trust.background === 'clear' && q.trust.complaints;

/** What a quote is best at among the ones that are in: "Lowest price", "Soonest visit" */
export function badgesFor(q: ProjectQuote, all: ProjectQuote[]): string[] {
  if (all.length < 2 || !all.includes(q)) return [];
  const only = (f: (x: ProjectQuote) => number) => all.every((x) => x === q || f(x) < f(q));
  return [
    only((x) => -x.price!) && 'Lowest price',
    only((x) => -whenRank(x.earliest)) && 'Soonest visit',
    only((x) => x.warrantyMonths) && 'Longest warranty',
    only((x) => x.rating ?? 0) && 'Best rated',
  ].filter((x): x is string => !!x);
}

/** How a quote does on something you said matters most */
export function factorText(factor: string, q: ProjectQuote, all: ProjectQuote[]): string {
  switch (factor) {
    case 'Price':
      return [money(q.price!), priceNote(q, all).toLowerCase()].filter(Boolean).join(', ');
    case 'Quality of Work':
      return q.askedBy === 'recommended' ? 'New to HouseCue, no jobs yet' : q.tier === 'Preferred' ? 'HouseCue Preferred pro' : q.tier === 'Approved' ? 'HouseCue Approved pro' : 'Provisional: still proving themselves';
    case 'Warranty':
      return q.warranty;
    case 'Timeline':
      return q.earliest ? `Can come ${q.earliest}` : 'No visit time given';
    case 'Responsiveness':
      return proDetails(q.pro).replies;
    case 'Reviews and Experience':
      return q.rating ? `★ ${q.rating} from ${q.reviews} reviews` : 'No reviews yet';
    default:
      return allChecked(q) ? 'License, insurance and background all checked' : 'Not everything is checked yet';
  }
}

/** Why they were asked, in a sentence */
function whyAsked(p: Project, q: ProjectQuote, f: VendorInfo): string {
  if (q.askedBy === 'recommended') return 'You recommended them to HouseCue. They joined, and this is their first request.';
  if (q.askedBy === 'you') return q.jobsWithYou ? 'You picked them, and they’ve worked for you before.' : f.favorite ? 'You picked them. They’re one of your favorites.' : 'You picked them.';
  const good = [q.rating && q.rating >= 4.6 && 'well rated', f.miles <= 10 && 'close by', f.fast && 'quick to reply', f.price === 1 && 'lower priced', q.tier === 'Preferred' && 'a HouseCue Preferred pro'].filter((x): x is string => !!x).slice(0, 3);
  return `Your agent recommended them${good.length ? `: ${listJoin(good)}` : ` for ${p.category.toLowerCase() === 'hvac' ? 'HVAC' : p.category.toLowerCase()} work near you`}.`;
}

/* ---------- the two flyouts ---------- */

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <Card gap={3} aria-labelledby={`hc-pf-${id}`}>
    <h3 id={`hc-pf-${id}`} className="hc-large-bold">
      {title}
    </h3>
    {children}
  </Card>
);
const Bullets = ({ items, icon, tone }: { items: string[]; icon: IconName; tone?: 'good' | 'warn' }) => (
  <ul className={`hc-pf-bullets${tone ? ` hc-pf-bullets--${tone}` : ''}`}>
    {items.map((x) => (
      <li key={x} className="hc-medium">
        <Icon name={icon} size={20} /> {x}
      </li>
    ))}
  </ul>
);

export type Back = { to: string; onClick: () => void };
export type QuoteActions = {
  open: boolean;
  onChoose: (q: ProjectQuote) => void;
  onAsk: (q: ProjectQuote) => void;
  onDecline: (q: ProjectQuote) => void;
  onUndo: (q: ProjectQuote) => void;
  onEstimate: (q: ProjectQuote) => void;
  /** Your Questions: ask everyone, add what this one told you, remind it */
  onAskAll: (/** Start with your agent’s */ agent?: boolean) => void;
  onAnswer: (q: ProjectQuote, question: Question) => void;
  onNudgeAnswers: (q: ProjectQuote) => void;
  /** Tell your agent how its advice was */
  onFeedback: (on: FeedbackOn) => void;
};

/** The profile of a pro who was asked, or one you recommended who hasn't joined yet */
export function ProFlyout({ p, names, name, actions, back, notice, onName, onReview, onFull, onNudge, onClose }: { /** Opened from another flyout: the way back to it */ back?: Back; notice?: ReactNode; p: Project; /** The pros to go through, in the list's order */ names: string[]; name: string; actions: QuoteActions; onName: (name: string) => void; onReview: (name: string) => void; /** Their full profile, a page (C15) */ onFull: (name: string) => void; onNudge: (names: string[]) => void; onClose: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const q = p.quotes.find((x) => x.pro === name);
  const joining = !q ? p.mine.recommended?.find((r) => r.name === name) : undefined;
  const at = Math.max(0, names.indexOf(name));
  const nudged = p.mine.nudged?.includes(name);
  const quoted = !!q?.price && q.status !== 'waiting';
  const nudge = actions.open && (
    <Button disabled={nudged} onClick={() => onNudge([name])}>
      {nudged ? 'Nudged Today' : 'Nudge'}
    </Button>
  );
  const footer = joining ? (
    nudge || undefined
  ) : q ? (
    <>
      {quoted ? <Button onClick={() => onReview(name)}>Review Quote</Button> : nudge}
      <Button variant="secondary" leadingIcon="chat" onClick={() => actions.onAsk(q)}>
        Message
      </Button>
    </>
  ) : undefined;
  return (
    <Flyout label={`${name}, pro profile`} title="Pro Profile" noun="pro" at={at} of={names.length} onMove={(i) => onName(names[i])} footer={footer} back={back} notice={notice} onClose={onClose}>
      {joining ? <Joining p={p} r={joining} /> : q && <Profile p={p} q={q} fresh={fresh} over={!actions.open} onReview={onReview} onFull={onFull} />}
    </Flyout>
  );
}

function Joining({ p, r }: { p: Project; r: RecommendedPro }) {
  return (
    <>
      <div className="hc-pf-head">
        <span className="hc-proj-avatar" aria-hidden>
          {initials(r.name)}
        </span>
        <div>
          <h2 className="hc-h4">{r.name}</h2>
          <p className="hc-small hc-muted">{r.trade} · not on HouseCue yet</p>
          <span className="hc-qv-tags">
            <StatusPill label="You recommended" tone="success" />
            <StatusPill label="Invited to join" tone="neutral" />
          </span>
        </div>
      </div>
      <Section id="next" title="What Happens Next">
        <Bullets icon="check" tone="good" items={[`We invited them at ${r.contact}.`, 'They join for free, and HouseCue checks their license, insurance and background.', `${p.title} is their first request, so they can quote as soon as they’re in.`]} />
        {r.why && <Field label="Why You Recommend Them" value={r.why} />}
      </Section>
    </>
  );
}

function Profile({ p, q, fresh, over, onReview, onFull }: { p: Project; q: ProjectQuote; fresh: boolean; over: boolean; onReview: (name: string) => void; onFull: (name: string) => void }) {
  const f = vendorFacts(q.pro, q.trade, fresh);
  const d = proDetails(q.pro);
  const isNew = q.askedBy === 'recommended';
  const past = jobsDoneBy(q.pro);
  const word = quoteWord(q, over);
  const quoted = !!q.price && q.status !== 'waiting';
  const live = liveQuotes(p);
  return (
    <>
      <div className="hc-pf-head">
        <span className="hc-proj-avatar" aria-hidden>
          {initials(q.pro)}
        </span>
        <div>
          <h2 className="hc-h4">{q.pro}</h2>
          <p className="hc-small hc-muted">{factsLine(q, f)}</p>
          <ProTags q={q} favorite={false} />
          <div className="hc-pf-actions">
            <FavoriteButton pro={{ name: q.pro, trade: q.trade, rating: q.rating ?? 0, reviews: q.reviews ?? 0 }} />
            <Button variant="secondary" size="small" onClick={() => onFull(q.pro)}>
              View Full Profile
            </Button>
          </div>
        </div>
      </div>
      <Section id="request" title="On This Request">
        <p className="hc-medium">{whyAsked(p, q, f)}</p>
        <div className="hc-pf-quote">
          <div>
            {quoted && <span className="hc-h4">{money(q.price!)}</span>}
            <span className="hc-small hc-muted">{quoted ? [priceNote(q, live), q.earliest && `can come ${q.earliest}`].filter(Boolean).join(' · ') : `Asked ${(q.asked ?? p.reported).replace(/^Today/, 'today')}`}</span>
          </div>
          <StatusPill label={word.label} tone={word.tone} />
          {quoted && (
            <Button variant="secondary" size="small" onClick={() => onReview(q.pro)}>
              See the Full Quote
            </Button>
          )}
        </div>
      </Section>
      <Section id="about" title="About">
        <dl className="hc-proj-fields">
          <Field label="What They Do" value={f.services} wide />
          <ContactFields name={q.pro} given={isNew ? (p.mine.recommended?.find((r) => r.name === q.pro)?.contact ?? '') : undefined}>
            <Field label="Based In" value={`${f.city}, ${f.miles} miles away`} />
          </ContactFields>
          <Field label="Prices" value={['Lower', 'About average', 'Higher'][f.price - 1]} />
          <Field label="Replies" value={isNew ? 'New here, no history yet' : f.replies} />
          <Field label="Emergencies" value={f.emergency ? '24/7' : 'Business hours'} />
          <Field label="Languages" value={f.languages} />
          <Field label="On HouseCue" value={isNew ? 'Just joined' : d.since.replace(/^On HouseCue since/, 'Since')} />
        </dl>
      </Section>
      <Section id="checked" title="Checked by HouseCue">
        <TrustRow trust={q.trust} inNetwork={q.inNetwork} />
      </Section>
      <Section id="you" title="With You">
        {past.length ? (
          <ul className="hc-pf-past">
            {past.map((j) => (
              <li key={`${j.title}${j.when}`} className="hc-medium">
                <span>{j.title}</span>
                <span className="hc-small hc-muted">{j.when}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hc-medium hc-muted">You haven’t used them before.</p>
        )}
      </Section>
      <Section id="score" title="What Homeowners Said">
        <HomeownerScore name={q.pro} trade={q.trade} isNew={isNew} />
      </Section>
      <Section id="reviews" title="Reviews">
        {q.rating && !isNew && <GoogleLine name={q.pro} rating={q.rating} reviews={q.reviews ?? 0} />}
        <ReviewThemes name={q.pro} trade={q.trade} isNew={isNew} />
        {!isNew && <h4 className="hc-medium-semibold hc-rep-latest">Latest from HouseCue Homeowners</h4>}
        <ProReviews name={q.pro} trade={q.trade} n={2} isNew={isNew} />
        {!isNew && (
          <Button variant="secondary" size="small" onClick={() => onFull(q.pro)}>
            See More on Their Full Profile
          </Button>
        )}
      </Section>
    </>
  );
}

/** A quote in full: the price and how it compares, what's in it, when, the terms, and what to check before choosing */
export function QuoteFlyout({ p, names, name, pickName, estimate, actions, back, notice, onName, onProfile, onSeen, onClose }: { p: Project; names: string[]; name: string; /** Opened from another flyout: the way back to it */ back?: Back; notice?: ReactNode; pickName?: string; /** An estimate visit you asked for */ estimate?: string; actions: QuoteActions; onName: (name: string) => void; onProfile: (name: string) => void; onSeen: (name: string) => void; onClose: () => void }) {
  const q = p.quotes.find((x) => x.pro === name);
  useEffect(() => {
    if (q) onSeen(name);
    // Opening it is what counts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);
  if (!q?.price) return null;
  const live = liveQuotes(p);
  const prices = live.map((x) => x.price!).sort((a, b) => a - b);
  const take = takeOn(p, q.id);
  const checks = checksFor(q, prices[Math.floor(prices.length / 2)] ?? 0);
  const canDecide = actions.open && q.status === 'in';
  const running = q.trust.background === 'running';
  const word = quoteWord(q, !actions.open);
  return (
    <Flyout
      label={`${name}’s quote`}
      title="Review Quote"
      back={back}
      notice={notice}
      noun="quote"
      at={Math.max(0, names.indexOf(name))}
      of={names.length}
      onMove={(i) => onName(names[i])}
      footer={
        <>
          {canDecide && (
            <Button disabled={running} onClick={() => actions.onChoose(q)}>
              {`Choose for ${money(q.price)}`}
            </Button>
          )}
          <Button variant="secondary" leadingIcon="chat" onClick={() => actions.onAsk(q)}>
            Ask a Question
          </Button>
          {canDecide && (
            <Button variant="tertiary" className="hc-qv-decline" onClick={() => actions.onDecline(q)}>
              Decline
            </Button>
          )}
        </>
      }
      onClose={onClose}
    >
      <div className="hc-pf-head">
        <span className="hc-proj-avatar" aria-hidden>
          {initials(q.pro)}
        </span>
        <div>
          <h2 className="hc-h4">{q.pro}</h2>
          <p className="hc-small hc-muted">
            {q.rating ? `★ ${q.rating} (${q.reviews}) · ` : ''}
            {q.city}
          </p>
          <Button variant="secondary" size="small" onClick={() => onProfile(q.pro)}>
            See Their Profile
          </Button>
        </div>
      </div>
      <ToldThem p={p} q={q} />
      <Card gap={2} aria-label="Price">
        <div className="hc-pf-price">
          <span className="hc-h2">{money(q.price)}</span>
          {q.revisedFrom && (
            <span className="hc-small hc-muted">
              was <s>{money(q.revisedFrom)}</s>
            </span>
          )}
          <StatusPill label={word.label} tone={word.tone} />
        </div>
        <span className="hc-qv-tags">
          {pickName === q.pro && <StatusPill label="Agent’s pick" tone="info" />}
          {badgesFor(q, live).map((b) => (
            <StatusPill key={b} label={b} tone="success" />
          ))}
        </span>
        <p className="hc-small">{[priceNote(q, live), rangeNote(p, q)].filter(Boolean).join('. ')}.</p>
        <table className="hc-proj-invoice">
          <tbody>
            {q.lines.map((l) => (
              <tr key={l.label}>
                <th scope="row" className="hc-medium">
                  {l.label}
                </th>
                <td className="hc-medium">{money(l.amount)}</td>
              </tr>
            ))}
            <tr className="hc-proj-invoice__total">
              <th scope="row" className="hc-medium-semibold">
                Total
              </th>
              <td className="hc-medium-semibold">{money(q.price)}</td>
            </tr>
          </tbody>
        </table>
      </Card>
      {(p.priorities.length > 0 || live.length > 1) && (
        <Section id="matters" title={p.priorities.length ? 'On What Matters Most to You' : 'Against the Other Quotes'}>
          <ol className="hc-pf-matters">
            {factorsOf(p.priorities).map((x, i) => (
              <li key={x}>
                <span className="hc-rq-rank" aria-hidden>
                  {i + 1}
                </span>
                <span>
                  <span className="hc-small hc-muted">{x}</span>
                  <span className="hc-medium">{factorText(x, q, live)}</span>
                  {placeOn(x, q, live) && (
                    <span>
                      <PlaceTag place={placeOn(x, q, live)!} />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}
      <Section id="questions" title="Your Questions">
        <VendorAnswers p={p} q={q} actions={actions} />
      </Section>
      <Section id="scope" title="What’s In It">
        <Bullets icon="check" tone="good" items={q.includes} />
        <h4 className="hc-medium-semibold">Not Included</h4>
        <Bullets icon="close-small" items={q.excludes} />
        {q.note && <Field label="Their Note" value={q.note} />}
      </Section>
      <Section id="terms" title="Timing and Terms">
        <dl className="hc-proj-fields">
          <Field label="Earliest Visit" value={q.earliest ?? 'Not given'} />
          <Field label="How Long It Takes" value={q.duration} />
          <Field label="Good Until" value={q.validUntil ?? 'Not given'} />
          <Field label="Warranty" value={q.warranty} wide />
          <Field label="Deposit" value={q.deposit} wide />
          <Field label="Payment" value={q.payment} wide />
          {estimate && <Field label="Estimate Visit" value={estimate} wide />}
        </dl>
      </Section>
      <Section id="checks" title="Before You Choose">
        {checks.length ? (
          <ul className="hc-proj-checks">
            {checks.map((c) => (
              <li key={c.text} className={`hc-medium hc-proj-checks--${c.tone}`}>
                <Icon name={c.tone === 'good' ? 'success' : c.tone === 'bad' ? 'error' : 'warning'} size={20} /> {c.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="hc-medium">Nothing to flag. Their license, insurance and background are checked.</p>
        )}
        {canDecide && (
          <div className="hc-proj-row">
            <Button variant="secondary" size="small" leadingIcon="calendar" onClick={() => actions.onEstimate(q)}>
              {estimate ? 'Change Estimate Visit' : 'Ask for an Estimate Visit'}
            </Button>
          </div>
        )}
        {actions.open && q.status === 'declined' && (
          <Button variant="tertiary" size="small" onClick={() => actions.onUndo(q)}>
            Undo Decline
          </Button>
        )}
      </Section>
      {take && (
        <Card gap={3} className="hc-proj-pick" aria-labelledby="hc-pf-take">
          <div className="hc-takes__head">
            <Icon name="agent" size={24} />
            <h3 id="hc-pf-take" className="hc-large-bold">
              Your Agent’s Take
            </h3>
            {take.tag && take.tag.label !== 'My pick' && <StatusPill label={take.tag.label} tone={take.tag.tone} />}
          </div>
          <TakeBody take={take} />
          <FeedbackLine p={p} on={`take:${q.pro}`} onFeedback={actions.onFeedback} />
        </Card>
      )}
    </Flyout>
  );
}
