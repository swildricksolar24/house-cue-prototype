import { useLocation } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { listJoin, plural } from '../../format';
import { accountOwnerPerson, isNewUser, NEW_PEOPLE, newHomeowner } from '../../prototype/newUser';
import { ExplainedTitle } from '../../shells/Explainer';
import { PlaceTag } from '../../standing/parts';
import { factorsOf, inTheRunning, placeOn } from '../../standing/rank';
import { allChecked, factorText, type QuoteActions } from './_pro-flyout';
import { projectMoney as money, type Project, type ProjectQuote } from './_project-data';
import { agentPick, whenRank } from './_project-parts';
import { weighed } from './_agent-take';
import type { QuoteAdvice } from './_quote-advice';
import { unanswered } from './_quote-questions';

/**
 * Review change (Agent's Advice): your agent talks to you, by name and in its own words. Its pick comes with the reasoning:
 * what you pay and get against the cheapest, how it did on each thing you said matters (good or bad), and what
 * would change its mind. What it thinks of each quote and of the job itself is in _agent-take.tsx. Everything is worked out from the quotes, never made up.
 * Then one card for the money: the fair price with your quotes on it, and what repairing, replacing or doing it yourself
 * would cost instead.
 */

/** What a has over b, in words */
function edges(a: ProjectQuote, b: ProjectQuote): string[] {
  return [
    a.price! < b.price! && `${money(b.price! - a.price!)} less`,
    a.warrantyMonths > b.warrantyMonths && `a longer warranty (${a.warranty})`,
    whenRank(a.earliest) < whenRank(b.earliest) && `an earlier visit (${a.earliest})`,
    (a.rating ?? 0) > (b.rating ?? 0) && (b.rating ? `better reviews (★ ${a.rating}, not ${b.rating})` : `reviews to go by (★ ${a.rating})`),
    a.tier === 'Preferred' && b.tier !== 'Preferred' && 'HouseCue Preferred status',
    allChecked(a) && !allChecked(b) && 'every check passed',
    a.inNetwork && !b.inNetwork && 'HouseCue’s payment hold',
    a.jobsWithYou > b.jobsWithYou && `${plural(a.jobsWithYou, 'job')} done for you before`,
  ].filter((x): x is string => !!x);
}
/** The Agent's line on the quotes, as it would say it to you */
const inFirst = (note: string) => note.replace(/your agent asks/g, 'I’ll ask').replace(/Your agent asked/g, 'I asked');
const short = (xs: string[], n = 3) => listJoin(xs.slice(0, n));

/** The reason in a sentence or two, starting with the money */
function reason(pick: ProjectQuote, others: ProjectQuote[], waiting: boolean): string {
  if (!others.length) return `I can’t compare it with anything yet${waiting ? ', so I’d wait for the others if you can' : ''}. Here’s how it looks on its own.`;
  const cheapest = [...others].sort((a, b) => a.price! - b.price!)[0];
  const extra = pick.price! - cheapest.price!;
  const gains = edges(pick, cheapest).filter((x) => !x.endsWith(' less') && !x.endsWith(' for you before'));
  if (extra > 0) return `They’re not the cheapest: ${cheapest.pro} is ${money(extra)} less. ${gains.length ? `For that ${money(extra)}, you get ${short(gains)}.` : 'But they’re the best balance of what you told me matters.'}`;
  const start = extra < 0 ? `They’re the lowest price, ${money(-extra)} under the next one` : `They’re level with ${cheapest.pro} for the lowest price`;
  return `${start}${gains.length ? `, and next to ${cheapest.pro} you also get ${short(gains)}` : ''}.`;
}

/** How the pick did on one thing, against whoever did best */
function against(factor: string, q: ProjectQuote, all: ProjectQuote[]): string {
  const place = placeOn(factor, q, all);
  if (!place || place.same) return place ? 'The same from everyone, so it didn’t sway me.' : '';
  if (place.at === 1) return place.tied ? 'Nobody beats it.' : `The best of your ${all.length} quotes.`;
  const top = all.filter((x) => placeOn(factor, x, all)!.at === 1);
  if (factor === 'Price') return `${listJoin(top.map((x) => x.pro))} ${top.length > 1 ? 'are' : 'is'} lowest, at ${money(top[0].price!)}.`;
  return `${listJoin(top.map((x) => x.pro))} ${top.length > 1 ? 'do' : 'does'} better: ${factorText(factor, top[0], all).replace(/^Can come /, '')}.`;
}

/** Your fair price as a band, with a mark for each quote; the words under it say the same */
function PriceLine({ low, high, quotes, pick }: { low: number; high: number; quotes: ProjectQuote[]; pick?: ProjectQuote }) {
  const all = [low, high, ...quotes.map((q) => q.price!)];
  const pad = (Math.max(...all) - Math.min(...all)) * 0.12 || 10;
  const from = Math.min(...all) - pad;
  const at = (n: number) => `${((n - from) / (Math.max(...all) + pad - from)) * 100}%`;
  return (
    <div className="hc-fair" aria-hidden>
      <div className="hc-fair__line">
        <span className="hc-fair__band" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
        {quotes.map((q) => (
          <span key={q.id} className={q.id === pick?.id ? 'hc-fair__mark hc-fair__mark--pick' : 'hc-fair__mark'} style={{ left: at(q.price!) }} title={`${q.pro}, ${money(q.price!)}`} />
        ))}
      </div>
      <div className="hc-fair__ends hc-small hc-muted">
        <span style={{ left: at(low) }}>{money(low)}</span>
        <span style={{ left: at(high) }}>{money(high)}</span>
      </div>
    </div>
  );
}

export function PickCard({ p, padding, open, chosen, actions, onTakes, onChange }: { p: Project; padding: 'medium' | 'large'; open: boolean; chosen?: string; actions: QuoteActions; /** My Take on each quote, in a flyout */ onTakes: () => void; /** Change what matters most (the request's form); not where the request can't be changed */ onChange?: () => void }) {
  const landlord = useLocation().pathname.startsWith('/landlord');
  const name = landlord ? (isNewUser('landlord') ? NEW_PEOPLE.landlord : accountOwnerPerson('landlord')).firstName : (isNewUser('homeowner') ? newHomeowner() : accountOwnerPerson('homeowner')).firstName;
  const quotes = weighed(p);
  const best = agentPick(quotes, p.priorities);
  if (!best)
    return (
      <Card padding={padding} gap={3} className="hc-proj-pick" aria-labelledby="hc-proj-pick-title">
        <div className="hc-proj-agent hc-proj-agent--plain">
          <Icon name="agent" size={24} />
          <div>
            <h2 id="hc-proj-pick-title" className="hc-large-bold">
              {name}, I’ll Pick One When Quotes Are In
            </h2>
            <p className="hc-medium">
              {p.priorities.length ? `You told me ${listJoin(p.priorities.slice(0, 3).map((x) => x.toLowerCase()))} matter${p.priorities.length > 1 ? '' : 's'} most, so I’ll weigh that first.` : 'I’ll weigh price, checks, warranty, reviews and how soon they can come.'} You’ll see why I chose them, and what the others do better.
            </p>
            {p.agentNote && open && <p className="hc-small hc-muted">{inFirst(p.agentNote)}</p>}
          </div>
        </div>
      </Card>
    );

  const { pick, order } = best;
  const live = inTheRunning(quotes);
  const more = p.quotes.some((q) => q.status === 'waiting');
  const others = order.filter((q) => q.id !== pick.id);
  const factors = factorsOf(p.priorities).slice(0, 3);
  const waitingOn = open ? unanswered(p, pick) : [];
  // Put each thing first in turn: who would win then?
  const changes = open && others.length ? factorsOf(p.priorities).concat('Price', 'Warranty', 'Timeline').filter((f, i, all) => all.indexOf(f) === i && f !== p.priorities[0]).map((f) => ({ f, to: agentPick(quotes, [f, ...p.priorities.filter((x) => x !== f)])!.pick })).filter((x) => x.to.id !== pick.id).slice(0, 2) : [];
  const running = pick.trust.background === 'running';

  return (
    <Card padding={padding} gap={4} className="hc-proj-pick" aria-labelledby="hc-proj-pick-title">
      <div className="hc-proj-agent hc-proj-agent--plain">
        <Icon name="agent" size={24} />
        <div>
          <h2 id="hc-proj-pick-title" className="hc-large-bold">
            {name}, {!others.length && open ? `${pick.pro} Is Your Only Quote So Far` : `${chosen ? 'I Recommended' : 'I’d Go With'} ${pick.pro}`}, {money(pick.price!)}
          </h2>
          <p className="hc-medium">{reason(pick, others, more)}</p>
          {pick.jobsWithYou > 0 && <p className="hc-medium">You know them, too: they’ve done {plural(pick.jobsWithYou, 'job')} for you.</p>}
          {chosen && chosen !== pick.pro && <p className="hc-medium">You went with {chosen}, and that’s your call to make.</p>}
          {p.agentNote && open && <p className="hc-small hc-muted">{inFirst(p.agentNote)}</p>}
        </div>
      </div>

      <section className="hc-advice__part" aria-labelledby="hc-advice-matters">
        <h3 id="hc-advice-matters" className="hc-medium-semibold">
          {p.priorities.length ? 'On What You Told Me Matters' : 'On What Usually Decides It'}
        </h3>
        <ol className="hc-advice__matters">
          {factors.map((f, i) => (
            <li key={f}>
              <span className="hc-rq-rank" aria-hidden>
                {i + 1}
              </span>
              <span className="hc-advice__fact">
                <span className="hc-small hc-muted">{f}</span>
                <span className="hc-medium-semibold">{f === 'Price' ? money(pick.price!) : factorText(f, pick, live)}</span>
                <span className="hc-small hc-muted">{against(f, pick, live)}</span>
                {placeOn(f, pick, live) && <PlaceTag place={placeOn(f, pick, live)!} />}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {open && others.length > 0 && (
        <section className="hc-advice__mind" aria-labelledby="hc-advice-mind">
          <div>
            <h3 id="hc-advice-mind" className="hc-medium-semibold">
              What Would Change My Mind
            </h3>
            <p className="hc-medium">
              {changes.length ? changes.map((x) => `If ${x.f.toLowerCase()} mattered most to you, I’d pick ${x.to.pro}.`.replace('..', '.')).join(' ') : `Not much. I tried price, warranty and timing as your top priority, and I’d still pick ${pick.pro}.`.replace('..', '.')}
              {waitingOn.length > 0 && ` I’m also waiting for ${pick.pro} to answer: “${waitingOn[0].text}”`}
            </p>
          </div>
          {onChange && (
            <Button variant="secondary" size="small" leadingIcon="edit" onClick={onChange}>
              Change What Matters
            </Button>
          )}
        </section>
      )}

      <div className="hc-proj-row">
        {open && (
          <Button size="small" disabled={running} onClick={() => actions.onChoose(pick)}>
            Choose {pick.pro}
          </Button>
        )}
        <Button variant="secondary" size="small" leadingIcon="agent" aria-haspopup="dialog" onClick={onTakes}>
          My Take on {others.length ? 'Each Quote' : 'This Quote'}
        </Button>
        {open && (
          <Button variant="secondary" size="small" leadingIcon="chat" onClick={() => actions.onAsk(pick)}>
            Ask a Question
          </Button>
        )}
        {open && running && <span className="hc-small hc-muted">You can choose them once their background check is done.</span>}
      </div>
    </Card>
  );
}

export function CostCard({ p, padding, advice }: { p: Project; padding: 'medium' | 'large'; advice: QuoteAdvice }) {
  const [low, high] = advice.range;
  const quotes = inTheRunning(p.quotes);
  const pick = p.selfRun ? undefined : agentPick(weighed(p), p.priorities)?.pick;
  const prices = quotes.map((q) => q.price!);
  const over = quotes.filter((q) => q.price! > high);
  const under = quotes.filter((q) => q.price! < low);
  const range = `${money(low)}–${money(high)}`;
  const mine = prices.length ? (Math.min(...prices) === Math.max(...prices) ? money(prices[0]) : `${money(Math.min(...prices))}–${money(Math.max(...prices))}`) : '';
  const verdict = !quotes.length
    ? 'I’ll check your quotes against this as they come in.'
    : over.length + under.length === 0
      ? quotes.length === 1
        ? 'Your quote is fair.'
        : `All ${quotes.length} of your quotes are fair, so you don’t need to choose on price alone.`
      : [
          over.length > 0 && `${listJoin(over.map((q) => q.pro))} ${over.length > 1 ? 'are' : 'is'} above it. Ask what’s included that others leave out.`,
          under.length > 0 && `${listJoin(under.map((q) => q.pro))} ${under.length > 1 ? 'are' : 'is'} below it. Check nothing is missing.`,
        ]
          .filter(Boolean)
          .join(' ');
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-quote-cost">
      <div className="hc-advice__part">
        <ExplainedTitle k="quote-advice">
          <h2 id="hc-quote-cost" className="hc-large-bold">
            What It Should Cost, and Your Options
          </h2>
        </ExplainedTitle>
        <p>
          <span className="hc-h3">{range}</span> <span className="hc-medium hc-muted">is a fair price near you</span>
        </p>
        {quotes.length > 0 && <PriceLine low={low} high={high} quotes={quotes} pick={pick} />}
        <p className="hc-medium">{verdict}</p>
      </div>
      <div className="hc-advice__part hc-advice__part--line">
        <h3 className="hc-medium-semibold">{advice.options.some((o) => o.label === 'Replace') ? 'Repair, Replace or Do It Yourself' : 'Hire a Pro or Do It Yourself'}</h3>
        <p className="hc-medium">
          {advice.why}
        </p>
        <ul className="hc-quote-options">
          {advice.options.map((o) => (
            <li key={o.label} className={o.label === advice.lean ? 'hc-quote-option hc-quote-option--lean' : 'hc-quote-option'}>
              <span className="hc-advice__option">
                <span className="hc-medium-semibold">{o.label}</span>
                {o.label === advice.lean && <StatusPill label="What I’d do" tone="info" />}
              </span>
              <span className="hc-large-bold">{o.cost}</span>
              {o.cost === range && mine && <span className="hc-small-bold hc-advice__mine">Your {quotes.length > 1 ? 'quotes' : 'quote'}: {mine}</span>}
              <span className="hc-small hc-muted">{o.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
