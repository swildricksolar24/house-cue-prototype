import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { listJoin, plural } from '../../format';
import { answerText, questionsOn } from '../../questions/store';
import { FeedbackLine, type FeedbackOn } from './_agent-feedback';
import { Flyout } from '../../shells/Flyout';
import { inTheRunning } from '../../standing/rank';
import { projectMoney as money, type Project, type ProjectQuote } from './_project-data';
import { agentPick, whenRank } from './_project-parts';
import type { QuoteAdvice } from './_quote-advice';
import { answerOn, itemFor, unanswered } from './_quote-questions';

/**
 * Review change (your agent's own view): My Take on each quote, its pick included: who it would suit, what your agent likes,
 * what gives it pause and what it doesn't know yet, in a flyout and in Review Quote. And Agent's Read on the Job, on Details
 * after your request, with a way to tell it how it did: what the work involves, whether it's worth doing, what waiting risks and how to tell it was done right. The takes are worked out
 * from the quote, the checks and the answers; the job is sample guidance by kind of work (_quote-advice.ts).
 */

/** The ones your agent chose between: the same after you've chosen, so its advice reads as it did */
export const weighed = (p: Project) => p.quotes.map((q): ProjectQuote => (q.status === 'chosen' || q.status === 'not-chosen' ? { ...q, status: 'in' } : q));

type Take = { tag?: { label: string; tone: 'info' | 'neutral' | 'warning' }; suits: string; likes: string[]; pauses: string[]; unsure?: string };

/** Your agent's opinion of one quote, against the others that are in */
export function takeOn(p: Project, id: string): Take | undefined {
  const quotes = weighed(p);
  const best = agentPick(quotes, p.priorities);
  const all = inTheRunning(quotes);
  const q = all.find((x) => x.id === id);
  if (!q || !best || p.selfRun) return undefined;
  const { pick, order } = best;
  const rest = all.filter((x) => x.id !== id);
  const isPick = pick.id === id;
  const several = rest.length > 0;
  const low = Math.min(...all.map((x) => x.price!));
  const months = Math.max(...all.map((x) => x.warrantyMonths));
  const days = all.map((x) => whenRank(x.earliest));
  const soonest = whenRank(q.earliest) === Math.min(...days);
  const trip = (x: ProjectQuote) => x.lines.find((l) => /trip/i.test(l.label))?.amount;
  const tripFree = all.filter((x) => trip(x) === undefined);
  const checked = q.trust.license && q.trust.insurance && q.trust.background === 'clear';
  const missing = [!q.trust.license && 'license', !q.trust.insurance && 'insurance', q.trust.background === 'none' && 'background'].filter((x): x is string => !!x);
  const risky = !q.inNetwork || !q.trust.complaints;
  // What they said to your questions
  const said = questionsOn(p.quoteRef).flatMap((x) => {
    const a = answerOn(p, q, x);
    return a && (a.kind === 'no' || a.kind === 'extra') ? [`Asked “${x.text}”, they said ${a.kind === 'no' ? 'no' : answerText(a)}${a.kind === 'no' && a.note ? `: “${a.note}”` : '.'}`] : [];
  });

  const likes = [
    q.jobsWithYou > 0 && `They’ve done ${plural(q.jobsWithYou, 'job')} for you, so you know how they work.`,
    several && q.price === low && 'The lowest price of the ones you have.',
    several && soonest && days.some((d) => d !== Math.min(...days)) && `They can come first, ${q.earliest}.`,
    several && q.warrantyMonths === months && all.some((x) => x.warrantyMonths < months) && `Nobody covers you for longer: ${q.warranty}.`,
    several && trip(q) === undefined && tripFree.length < all.length && 'No separate trip fee on the bill.',
    (q.rating ?? 0) >= 4.7 && (q.reviews ?? 0) >= 50 && `★ ${q.rating} across ${q.reviews} reviews is a strong record.`,
    q.tier === 'Preferred' && 'They’re HouseCue Preferred, our highest level.',
    checked && q.trust.complaints && 'License, insurance and background all check out.',
  ].filter((x): x is string => !!x);
  const pauses = [
    !q.trust.complaints && 'There’s an open complaint against them.',
    !q.inNetwork && 'You’d pay them directly, without HouseCue holding the money until you’re happy.',
    missing.length > 0 && `I couldn’t confirm their ${listJoin(missing)}.`,
    q.trust.background === 'running' && 'Their background check is still running, so you can’t choose them yet.',
    several && q.price! > low && `${money(q.price! - low)} more than the lowest quote.`,
    several && trip(q) !== undefined && tripFree.length > 0 && `${money(trip(q)!)} of the price is a trip fee that ${plural(tripFree.length, 'other')} ${tripFree.length === 1 ? 'doesn’t' : 'don’t'} charge.`,
    several && q.warrantyMonths < months && `A shorter warranty than you could get: ${q.warranty}.`,
    several && whenRank(q.earliest) === Math.max(...days) && !soonest && `The longest wait: ${q.earliest ?? 'no date given'}.`,
    ...said,
    (q.reviews ?? 0) < 50 && (q.rating ? `Only ${plural(q.reviews ?? 0, 'review')} to go on.` : 'No reviews to go on yet.'),
    !q.jobsWithYou && 'You haven’t worked with them before.',
  ].filter((x): x is string => !!x);

  const less = pick.price! - q.price!;
  const later = whenRank(q.earliest) > whenRank(pick.earliest);
  const extra = less < 0 ? ` and you don’t mind paying ${money(-less)} more` : '';
  const suits = !several
    ? 'It’s the only quote in, so I’d hold my opinion until there’s something to compare it with.'
    : isPick
      ? p.priorities.length
        ? `The best fit, going by what you told me: ${listJoin(p.priorities.slice(0, 3).map((x) => x.toLowerCase()))}.`
        : 'The best all-rounder. You haven’t told me what matters most, so I weighed everything.'
      : risky
        ? 'I’d skip this one, unless they can clear up what’s below.'
        : less > 0
          ? `Good if saving ${money(less)} matters more to you${later ? ` and you can wait until ${q.earliest}` : ''}.`
          : q.warrantyMonths > pick.warrantyMonths
            ? `Good if you want the longer warranty${extra}.`
            : whenRank(q.earliest) < whenRank(pick.earliest)
              ? `Good if you need someone sooner${extra}.`
              : (q.rating ?? 0) > (pick.rating ?? 0)
                ? `Good if you go by reviews first${extra}.`
                : `A backup, if ${pick.pro} falls through.`;
  const open = unanswered(p, q);
  return {
    tag: !several ? undefined : isPick ? { label: 'My pick', tone: 'info' } : risky ? { label: 'I’d be careful', tone: 'warning' } : order[1]?.id === id ? { label: 'Runner-up', tone: 'neutral' } : undefined,
    suits: several && !risky && missing.length ? `${suits} Get their ${listJoin(missing)} confirmed first.` : suits,
    likes: likes.slice(0, 3),
    pauses: pauses.slice(0, 3),
    unsure: open.length ? `They haven’t answered “${open[0].text}”${open.length > 1 ? ` and ${plural(open.length - 1, 'other question')}` : ''}` : undefined,
  };
}

const Points = ({ title, items, good, none }: { title: string; items: string[]; good?: boolean; none: string }) => (
  <div className="hc-take__side">
    <span className="hc-small-bold hc-take__label">{title}</span>
    {items.length ? (
      <ul className={`hc-pf-bullets${good ? ' hc-pf-bullets--good' : ''}`}>
        {items.map((x) => (
          <li key={x} className="hc-small">
            <Icon name={good ? 'check' : 'minus'} size={16} /> {x}
          </li>
        ))}
      </ul>
    ) : (
      <p className="hc-small hc-muted">{none}</p>
    )}
  </div>
);

/** One take: who it suits, likes and pauses, and what's still unknown */
export function TakeBody({ take }: { take: Take }) {
  return (
    <div className="hc-take">
      <p className="hc-medium">
        <strong>In short:</strong> {take.suits}
      </p>
      <div className="hc-take__sides">
        <Points title="What I Like" items={take.likes} good none="Nothing stands out yet." />
        <Points title="What Gives Me Pause" items={take.pauses} none="Nothing worth worrying about." />
      </div>
      {take.unsure && (
        <p className="hc-small hc-take__unsure">
          <Icon name="help" size={16} /> <span>What I don’t know yet: {take.unsure}</span>
        </p>
      )}
    </div>
  );
}

/** Every quote's take, the agent's order, in a flyout (Agent's Advice and the Quotes card). Review Quote takes its place, with a way back */
export function TakesFlyout({ p, open, at, back, notice, onReview, onDecline, onUndo, onFeedback, onClose }: { p: Project; /** Still choosing: you can decline from here */ open: boolean; /** Opened from the request's flyout: back to it */ back?: { to: string; onClick: () => void }; notice?: ReactNode; onDecline: (q: ProjectQuote) => void; onUndo: (q: ProjectQuote) => void; onFeedback: (on: FeedbackOn) => void; /** Back from this one's quote: it's shown first */ at?: string; onReview: (name: string, order: string[]) => void; onClose: () => void }) {
  const list = useRef<HTMLUListElement>(null);
  const order = agentPick(weighed(p), p.priorities)?.order ?? [];
  const names = order.map((q) => q.pro);
  const declined = p.quotes.filter((q) => q.price && q.status === 'declined');
  // The one you declined leaves the list with its button: focus stays in the flyout
  const out = useRef(declined.length);
  useEffect(() => {
    if (out.current !== declined.length) list.current?.closest<HTMLElement>('.hc-flyout__panel')?.focus({ preventScroll: true });
    out.current = declined.length;
  }, [declined.length]);
  useEffect(() => {
    const item = at ? list.current?.children[names.indexOf(at)] : undefined;
    const body = item?.closest('.hc-flyout__body');
    // Only the flyout scrolls: scrollIntoView would move the phone frame with it
    if (item && body) body.scrollTop += item.getBoundingClientRect().top - body.getBoundingClientRect().top - 16;
    // Only when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const title = `My Take on ${order.length !== 1 ? 'Each Quote' : 'This Quote'}`;
  return (
    <Flyout label={title} title={title} back={back} notice={notice} onClose={onClose}>
      {back && <h2 className="hc-h4">{title}</h2>}
      <p className="hc-medium">This is your agent. Here’s my honest opinion, from their quotes, their checks and what they’ve told us.</p>
      {!order.length && <p className="hc-medium hc-muted">You’ve declined every quote. Undo one below, or get more quotes.</p>}
      <ul className="hc-takes" ref={list}>
        {order.map((q) => {
          const take = takeOn(p, q.id);
          return (
            take && (
              <li key={q.id}>
                <Card gap={3} aria-label={`${q.pro}, ${money(q.price!)}`} className={take.tag?.label === 'My pick' ? 'hc-proj-pick' : undefined}>
                  <div className="hc-takes__head">
                    <h3 className="hc-medium-semibold">
                      {q.pro}, {money(q.price!)}
                    </h3>
                    {take.tag && <StatusPill label={take.tag.label} tone={take.tag.tone} />}
                  </div>
                  <TakeBody take={take} />
                  <div className="hc-takes__foot">
                    <Button size="small" className="hc-takes__review" aria-label={`Review ${q.pro}’s quote`} onClick={() => onReview(q.pro, names)}>
                      Review Quote
                    </Button>
                    {open && p.quotes.some((x) => x.id === q.id && x.status === 'in') && (
                      <Button variant="tertiary" size="small" className="hc-qv-decline" aria-haspopup="dialog" aria-label={`Decline ${q.pro}’s quote`} onClick={() => onDecline(q)}>
                        Decline
                      </Button>
                    )}
                    <FeedbackLine p={p} on={`take:${q.pro}`} onFeedback={onFeedback} />
                  </div>
                </Card>
              </li>
            )
          );
        })}
      </ul>
      {open && declined.length > 0 && (
        <section className="hc-takes__out" aria-labelledby="hc-takes-out">
          <h3 id="hc-takes-out" className="hc-small-bold hc-muted">
            Declined
          </h3>
          <ul>
            {declined.map((q) => (
              <li key={q.id}>
                <span className="hc-medium hc-muted">
                  {q.pro}, {money(q.price!)}
                </span>
                <Button variant="tertiary" size="small" aria-label={`Undo declining ${q.pro}`} onClick={() => onUndo(q)}>
                  Undo Decline
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Flyout>
  );
}

const YEAR = 2026;
/** How old yours is, and what that means */
function ageLine(p: Project): string {
  const item = itemFor(p);
  const age = item?.installed ? YEAR - item.installed : 0;
  if (!item || age <= 0) return '';
  const name = /^[A-Z]{2}/.test(item.name) ? item.name : item.name.toLowerCase();
  const least = Number(item.life?.match(/\d+/)?.[0] ?? 0);
  const left = least - age;
  return `Your ${name} is about ${plural(age, 'year')} old${item.life ? `, and most last ${item.life.replace(/ years?$/, '')} years` : ''}${!least ? '' : left <= 0 ? ', so I’d start planning for a new one either way' : left <= 2 ? ', so I’d start setting money aside for the next one' : ', so it should have years left'}. `;
}

export function JobCard({ p, padding, advice, onFeedback }: { p: Project; padding: 'medium' | 'large'; advice: QuoteAdvice; onFeedback: (on: FeedbackOn) => void }) {
  const { read } = advice;
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-job-read">
      <div>
        <h2 id="hc-job-read" className="hc-large-bold">
          Agent’s Read on the Job
        </h2>
        {p.facts.length > 0 && <p className="hc-small hc-muted">Going by what you told me: {p.facts.map((f) => `${f.q} ${f.a}.`).join(' ')}</p>}
      </div>
      <dl className="hc-read">
        <div>
          <dt className="hc-medium-semibold">What They’ll Do</dt>
          <dd className="hc-medium">{read.does}</dd>
        </div>
        <div>
          <dt className="hc-medium-semibold">Is It Worth Doing?</dt>
          <dd className="hc-medium">
            {read.worth} {ageLine(p)}
          </dd>
        </div>
        <div>
          <dt className="hc-medium-semibold">If You Wait</dt>
          <dd className="hc-medium">{read.wait}</dd>
        </div>
        <div>
          <dt className="hc-medium-semibold">How You’ll Know It Was Done Right</dt>
          <dd className="hc-medium">
            <ul className="hc-pf-bullets hc-pf-bullets--good">
              {read.good.map((x) => (
                <li key={x}>
                  <Icon name="check" size={20} /> {x}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
      <p className="hc-small hc-take__unsure">
        <Icon name="help" size={16} /> <span>What I can’t tell from here: {read.unsure}</span>
      </p>
      <FeedbackLine p={p} on="job" onFeedback={onFeedback} />
    </Card>
  );
}
