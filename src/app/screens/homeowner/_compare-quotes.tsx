import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { answeredText, questionsOn, useQuestionsChanged } from '../../questions/store';
import { ExplainedTitle } from '../../shells/Explainer';
import { allChecked, badgesFor, factorText, liveQuotes, priceNote, type QuoteActions } from './_pro-flyout';
import { proDetails, projectMoney as money, type Project, type ProjectQuote } from './_project-data';
import { agentPick, checksFor, whenRank } from './_project-parts';
import { AnswerCell, answerOn, AnswersIn, ideasFor, unanswered } from './_quote-questions';
import { quoteWord } from './_quote-vendors';
import { PlaceTag } from '../../standing/parts';
import { factorsOf, placeOn, type Place } from '../../standing/rank';
import './_quote-page.css';

/**
 * Review change (quote page, the Quotes tab): first a card per quote with what usually decides it (price, visit, warranty, rating,
 * what it's best at), to sort, open in full (Review Quote) and choose from. Then the ones ticked, side by side: what you said
 * matters most comes first, in your order, then the price, the work, timing and the pro. The pros' names, prices and places
 * stay under the tabs as you scroll. A row where they all say the same is one line across, and Hide What's the Same leaves
 * only the rows where they differ.
 */

type Sort = 'best' | 'price' | 'when' | 'rating' | 'warranty';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'when', label: 'Soonest Visit' },
  { value: 'rating', label: 'Best Rated' },
  { value: 'warranty', label: 'Longest Warranty' },
];
const MAX = 4;

type Row = { id: string; label: string; /** Your #1… */ rank?: number; /** What each says, to tell if they're the same */ text: (q: ProjectQuote) => string; show?: (q: ProjectQuote) => ReactNode; /** Higher is better */ rate?: (q: ProjectQuote) => number; /** Its place among every quote that's in, instead of Best */ place?: (q: ProjectQuote) => Place | undefined };

export function CompareQuotes({ p, mobile, asked, pickName, estimates, actions, onProfile, onReview: review, onMore, onNudgeAll, onTakes }: { p: Project; mobile: boolean; asked: boolean; pickName?: string; estimates: Record<string, string>; actions: QuoteActions; onProfile: (name: string) => void; onReview: (name: string, /** To go through them as they're shown */ order: string[]) => void; onMore: () => void; onNudgeAll: (names: string[]) => void; /** Your agent's take on each, in a flyout; not when you handle it yourself */ onTakes?: () => void }) {
  const { open } = actions;
  useQuestionsChanged();
  const questions = questionsOn(p.quoteRef);
  const followUps = open && !p.selfRun ? ideasFor(p).filter((x) => x.followUp).length : 0;
  const all = p.quotes.filter((q) => q.price && q.status !== 'waiting');
  const live = liveQuotes(p);
  const waiting = p.quotes.filter((q) => q.status === 'waiting');
  const reviewed = p.mine.reviewed ?? [];
  const [sort, setSort] = useState<Sort>(pickName ? 'best' : 'price');
  const [ids, setIds] = useState<string[] | null>(null);
  const [hideSame, setHideSame] = useState(false);
  // The names sit outside the table's scroller, to stay at the top of the page; the two scroll sideways together
  const heads = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const follow = (from: HTMLDivElement, to: HTMLDivElement | null) => {
    if (to && to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft;
  };
  const by: Record<Sort, (a: ProjectQuote, b: ProjectQuote) => number> = {
    best: (a, b) => Number(b.pro === pickName) - Number(a.pro === pickName) || a.price! - b.price!,
    price: (a, b) => a.price! - b.price!,
    when: (a, b) => whenRank(a.earliest) - whenRank(b.earliest),
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
    warranty: (a, b) => b.warrantyMonths - a.warrantyMonths,
  };
  // Declined ones last, whatever the order
  const list = [...all].sort((a, b) => Number(a.status === 'declined') - Number(b.status === 'declined') || by[sort](a, b));
  const onReview = (name: string) => review(name, list.map((q) => q.pro));
  const starting = list.filter((q) => q.status !== 'declined').slice(0, MAX).map((q) => q.id);
  const on = (ids ?? starting).filter((id) => all.some((q) => q.id === id));
  const compared = list.filter((q) => on.includes(q.id));
  const toggle = (id: string) => setIds(on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
  const prices = live.map((q) => q.price!).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)] ?? 0;
  const toNudge = waiting.map((q) => q.pro).filter((n) => !p.mine.nudged?.includes(n));

  // Each quote's place: on each thing that matters most, and overall, in your agent's order (its pick is 1st)
  const factors = factorsOf(p.priorities);
  const order = pickName ? (agentPick(p.quotes, p.priorities)?.order ?? []) : [];
  const overall = (q: ProjectQuote): Place | undefined => {
    const at = order.findIndex((x) => x.id === q.id);
    return at < 0 || order.length < 2 ? undefined : { factor: 'Overall', at: at + 1, of: order.length, tied: false, same: false };
  };

  const decide = (q: ProjectQuote) => {
    const word = quoteWord(q, !open);
    if (open && q.status === 'in')
      return (
        <Button size="small" disabled={q.trust.background === 'running'} aria-label={`Choose ${q.pro}, ${money(q.price!)}`} onClick={() => actions.onChoose(q)}>
          Choose
        </Button>
      );
    if (open && q.status === 'declined')
      return (
        <Button variant="tertiary" size="small" aria-label={`Undo declining ${q.pro}`} onClick={() => actions.onUndo(q)}>
          Undo Decline
        </Button>
      );
    return <StatusPill label={word.label} tone={word.tone} />;
  };

  /** Review Quote and Choose, on each card and again at the end of its column */
  const buttons = (q: ProjectQuote) => (
    <div className="hc-cq-btns">
      <Button variant="secondary" size="small" aria-label={`Review ${q.pro}’s quote`} onClick={() => onReview(q.pro)}>
        Review Quote
      </Button>
      {q.status !== 'declined' || open ? decide(q) : null}
    </div>
  );

  /* ---- a card each ---- */
  const card = (q: ProjectQuote) => {
    const warn = checksFor(q, median).filter((c) => c.tone !== 'good');
    const isOn = on.includes(q.id);
    const checking = open && q.status === 'in' && q.trust.background === 'running';
    return (
      <li key={q.id} className={`hc-cq-card${q.pro === pickName ? ' hc-cq-card--pick' : ''}${q.status === 'declined' ? ' hc-cq-card--off' : ''}`}>
        <span className="hc-qv-tags">
          {q.pro === pickName && <StatusPill label="Agent’s pick" tone="info" />}
          {badgesFor(q, live).map((b) => (
            <StatusPill key={b} label={b} tone="success" />
          ))}
          {open && q.status === 'in' && !reviewed.includes(q.pro) && <StatusPill label="Not reviewed" tone="neutral" />}
          {q.status === 'declined' && <StatusPill label="Declined" tone="neutral" />}
          {q.status === 'in' && p.mine.feedback?.[q.pro] && <StatusPill label="Asked to improve" tone="warning" />}
        </span>
        <div>
          <button type="button" className="hc-medium-semibold hc-qv-name hc-focus-ring" title={`See ${q.pro}’s profile`} onClick={() => onProfile(q.pro)}>
            {q.pro}
          </button>
          <p className="hc-h3">
            {money(q.price!)}
            {q.revisedFrom && (
              <span className="hc-small hc-muted">
                {' '}
                was <s>{money(q.revisedFrom)}</s>
              </span>
            )}
          </p>
          {priceNote(q, live) && <p className="hc-small hc-muted">{priceNote(q, live)}</p>}
        </div>
        <ul className="hc-cq-facts">
          <li className="hc-small">
            <Icon name="calendar" size={16} /> {estimates[q.pro] ? `Estimate visit ${estimates[q.pro]}` : q.earliest ? `Can come ${q.earliest}` : 'No visit time given'}
          </li>
          <li className="hc-small">
            <Icon name="shield" size={16} /> {q.warranty}
          </li>
          <li className="hc-small">
            <Icon name="star" size={16} /> {q.rating ? `${q.rating} from ${q.reviews} reviews` : 'No reviews yet'}
          </li>
          {warn.length > 0 && (
            <li className="hc-small hc-cq-facts__warn">
              <Icon name="warning" size={16} /> {checking ? 'You can choose them once their background check is done' : warn.length === 1 ? warn[0].text : `${warn.length} things to check`}
            </li>
          )}
        </ul>
        {placeOn(factors[0], q, live) && (
          <div>
            <p className="hc-small hc-muted">{p.priorities.length ? 'On what matters most to you' : 'Against the other quotes'}</p>
            <ol className="hc-places">
              {factors.slice(0, 3).map((f, i) => (
                <li key={f} className="hc-small">
                  <span className="hc-rq-rank" aria-hidden>
                    {i + 1}
                  </span>
                  {f}
                  <PlaceTag place={placeOn(f, q, live)!} />
                </li>
              ))}
              {overall(q) && (
                <li className="hc-small-bold">
                  Overall
                  <PlaceTag place={overall(q)!} />
                </li>
              )}
            </ol>
          </div>
        )}
        <div className="hc-cq-card__end">
          {all.length > 1 && <Checkbox label="Compare" aria-label={`Compare ${q.pro}`} checked={isOn} disabled={!isOn && on.length >= MAX} onChange={() => toggle(q.id)} />}
          {buttons(q)}
          {open && q.status === 'in' && (
            <Button variant="tertiary" size="small" className="hc-qv-decline" aria-label={`Decline ${q.pro}’s quote, or tell them it’s behind`} onClick={() => actions.onDecline(q)}>
              Decline
            </Button>
          )}
        </div>
      </li>
    );
  };

  /* ---- side by side ---- */
  const yesNo = (ok: boolean, yes: string, no: string) => (
    <span className={`hc-small hc-cq-yn hc-cq-yn--${ok ? 'yes' : 'no'}`}>
      <Icon name={ok ? 'success' : 'warning'} size={16} /> {ok ? yes : no}
    </span>
  );
  const FACTOR_ROWS: Record<string, Omit<Row, 'rank'>> = {
    Price: { id: 'price', label: 'Price', text: (q) => String(q.price), show: (q) => <span className="hc-large-bold">{money(q.price!)}</span>, rate: (q) => -q.price! },
    'Quality of Work': { id: 'quality', label: 'Quality of Work', text: (q) => factorText('Quality of Work', q, live), rate: (q) => ({ Preferred: 2, Approved: 1, Provisional: 0 })[q.tier] },
    Warranty: { id: 'warranty', label: 'Warranty', text: (q) => q.warranty, rate: (q) => q.warrantyMonths },
    Timeline: { id: 'when', label: 'Earliest Visit', text: (q) => q.earliest ?? 'Not given', rate: (q) => -Math.min(whenRank(q.earliest), 999) },
    Responsiveness: { id: 'replies', label: 'Replies', text: (q) => proDetails(q.pro).replies, rate: (q) => (q.tier === 'Preferred' ? 1 : 0) },
    'Reviews and Experience': { id: 'reviews', label: 'Reviews', text: (q) => (q.rating ? `★ ${q.rating} from ${q.reviews} reviews` : 'No reviews yet'), rate: (q) => q.rating ?? 0 },
    'Licensed and Insured': { id: 'checked', label: 'Licensed and Insured', text: (q) => (allChecked(q) ? 'All checked' : 'Not everything checked'), show: (q) => yesNo(allChecked(q), 'All checked', 'Not everything checked'), rate: (q) => Number(allChecked(q)) },
  };
  const mattered = factors.filter((f) => FACTOR_ROWS[f]);
  const factor = (...fs: string[]): Row[] => fs.filter((f) => !mattered.includes(f)).map((f) => FACTOR_ROWS[f]);
  const uniq = (xs: string[]) => [...new Set(xs)];
  const scope = uniq(compared.flatMap((q) => [...q.includes, ...q.excludes]));
  const YOURS = 'Your Questions';
  const groups: { title: string; rows: Row[] }[] = [
    {
      title: p.priorities.length ? 'What Matters Most to You' : 'What Usually Decides It',
      rows: [
        ...mattered.map((f, i): Row => ({ ...FACTOR_ROWS[f], rank: i + 1, place: (q) => placeOn(f, q, live) })),
        ...(order.length > 1 ? [{ id: 'overall', label: 'Overall', text: (q: ProjectQuote) => String(overall(q)?.at ?? '—'), show: (q: ProjectQuote) => (overall(q) ? null : <span className="hc-small hc-muted">Not ranked</span>), place: overall }] : []),
      ],
    },
    {
      title: YOURS,
      rows: [
        ...(compared.some((q) => unanswered(p, q).length) ? [{ id: 'ask-in', label: 'Answers In', text: (q: ProjectQuote) => q.id, show: (q: ProjectQuote) => <AnswersIn p={p} q={q} actions={actions} /> }] : []),
        ...questions.map((x): Row => ({
        id: `ask-${x.id}`,
        label: x.text,
        // One still waiting is never "the same"
        text: (q) => {
          const a = answerOn(p, q, x);
          return a ? answeredText(a) : `Waiting on ${q.pro}`;
        },
        show: (q) => <AnswerCell p={p} q={q} x={x} actions={actions} />,
        })),
      ],
    },
    {
      title: 'Price',
      rows: [
        ...factor('Price'),
        ...uniq(compared.flatMap((q) => q.lines.map((l) => l.label))).map((label): Row => {
          const amount = (q: ProjectQuote) => q.lines.find((l) => l.label === label)?.amount;
          return { id: `line-${label}`, label, text: (q) => (amount(q) !== undefined ? money(amount(q)!) : 'No charge') };
        }),
        { id: 'deposit', label: 'Deposit', text: (q) => (q.inNetwork ? 'None. Held on your card until you sign off' : '25% up front, outside HouseCue’s hold'), rate: (q) => Number(q.inNetwork) },
      ],
    },
    {
      title: 'What’s Included',
      rows: scope.map((x): Row => {
        const state = (q: ProjectQuote) => (q.includes.includes(x) ? 'Included' : q.excludes.includes(x) ? 'Not included' : 'Not mentioned');
        return {
          id: `in-${x}`,
          label: x,
          text: state,
          show: (q) => (
            <span className={`hc-small hc-cq-yn hc-cq-yn--${state(q) === 'Included' ? 'yes' : 'off'}`}>
              <Icon name={state(q) === 'Included' ? 'check' : state(q) === 'Not included' ? 'close-small' : 'help'} size={16} /> {state(q)}
            </span>
          ),
        };
      }),
    },
    { title: 'Timing and Terms', rows: [...factor('Timeline'), { id: 'takes', label: 'Time on the Job', text: (q) => q.duration }, ...factor('Warranty'), { id: 'until', label: 'Good Until', text: (q) => q.validUntil ?? 'Not given' }] },
    {
      title: 'The Pro',
      rows: [
        ...factor('Reviews and Experience', 'Quality of Work', 'Responsiveness'),
        { id: 'you', label: 'With You', text: (q) => (q.jobsWithYou ? `${plural(q.jobsWithYou, 'job')} before` : 'New to you') },
        { id: 'near', label: 'Jobs Near You', text: (q) => String(q.nearbyJobs ?? 0), rate: (q) => q.nearbyJobs ?? 0 },
        { id: 'license', label: 'License', text: (q) => String(q.trust.license), show: (q) => yesNo(q.trust.license, 'Licensed', 'Not on file') },
        { id: 'insurance', label: 'Insurance', text: (q) => String(q.trust.insurance), show: (q) => yesNo(q.trust.insurance, 'Insured', 'Not verified') },
        { id: 'background', label: 'Background Check', text: (q) => q.trust.background, show: (q) => yesNo(q.trust.background === 'clear', 'Passed', q.trust.background === 'running' ? 'Still running' : 'Not checked') },
        { id: 'complaints', label: 'Complaints', text: (q) => String(q.trust.complaints), show: (q) => yesNo(q.trust.complaints, 'None open', 'One open') },
      ],
    },
  ];
  const same = (r: Row) => new Set(compared.map(r.text)).size < 2;
  const sameCount = groups.flatMap((g) => g.rows).filter(same).length;
  const shown = groups.map((g) => ({ ...g, rows: hideSame ? g.rows.filter((r) => !same(r)) : g.rows })).filter((g) => g.rows.length || (g.title === YOURS && open && asked && !questions.length));
  /** One line across. A row with places or questions keeps a cell each: the places and buttons are each vendor's own */
  const merged = (r: Row) => same(r) && !r.place && !r.id.startsWith('ask-');
  const best = (r: Row, q: ProjectQuote) => !!r.rate && !same(r) && compared.length > 1 && r.rate(q) === Math.max(...compared.map(r.rate)) && compared.filter((x) => r.rate!(x) === r.rate!(q)).length <= compared.length / 2;

  const table = compared.length > 1 && (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-cq-side">
      <div className="hc-proj-card-head">
        <h2 id="hc-cq-side" className="hc-large-bold">
          Compare
        </h2>
        {sameCount > 0 && (
          <Button variant="secondary" size="small" aria-pressed={hideSame} onClick={() => setHideSame(!hideSame)}>
            {hideSame ? 'Show Everything' : `Hide What’s the Same (${sameCount})`}
          </Button>
        )}
      </div>
      <div className="hc-cq-side" style={{ '--hc-cq-n': compared.length } as CSSProperties}>
      <div ref={heads} className="hc-cq-heads" onScroll={(e) => follow(e.currentTarget, body.current)}>
        <div className="hc-cq-heads__row">
          <span className="hc-small hc-muted hc-cq-heads__count">
            {compared.length} of {all.length} quotes
          </span>
          {compared.map((q) => (
            <div key={q.id} className={`hc-cq-head${q.pro === pickName ? ' hc-cq-head--pick' : ''}`}>
              {q.pro === pickName && (
                <span className="hc-cq-head__pick">
                  <Icon name="agent" size={16} /> Agent’s Pick
                </span>
              )}
              <button type="button" className="hc-medium-semibold hc-qv-name hc-focus-ring" title={`See ${q.pro}’s profile`} onClick={() => onProfile(q.pro)}>
                {q.pro}
              </button>
              <span className="hc-large-bold">{money(q.price!)}</span>
            </div>
          ))}
        </div>
      </div>
      <div ref={body} className="hc-proj-cmp-wrap" tabIndex={0} role="region" aria-label="Compare quotes" onScroll={(e) => follow(e.currentTarget, heads.current)}>
        <table className="hc-proj-cmp hc-cq-table">
          <colgroup>
            <col className="hc-cq-col-label" />
            {compared.map((q) => (
              <col key={q.id} />
            ))}
          </colgroup>
          {/* The names again, for screen readers: the ones you see are above, so they can stay in view */}
          <thead className="hc-visually-hidden">
            <tr>
              <th scope="col">What</th>
              {compared.map((q) => (
                <th key={q.id} scope="col">
                  {q.pro}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((g) => (
              <Fragment key={g.title}>
                <tr className="hc-cq-group">
                  <th scope="colgroup" colSpan={compared.length + 1}>
                    <span className={g.title === YOURS ? 'hc-cq-group__in' : undefined}>
                      {g.title}
                      {g.title === YOURS && open && asked && (
                        <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => actions.onAskAll()}>
                          Ask All Vendors
                        </Button>
                      )}
                      {g.title === YOURS && asked && followUps > 0 && (
                        <Button variant="secondary" size="small" leadingIcon="agent" onClick={() => actions.onAskAll(true)}>
                          {plural(followUps, 'Follow-Up')} From Your Agent
                        </Button>
                      )}
                    </span>
                  </th>
                </tr>
                {g.title === YOURS && !questions.length && (
                  <tr>
                    <td colSpan={compared.length + 1} className="hc-cq-none">
                      <span className="hc-small hc-muted">Nothing asked yet. Ask every vendor the same thing, and their answers line up here.</span>
                    </td>
                  </tr>
                )}
                {g.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      {r.rank && (
                        <span className="hc-rq-rank" aria-label={`Your number ${r.rank}`}>
                          {r.rank}
                        </span>
                      )}{' '}
                      {r.label}
                    </th>
                    {merged(r) && (
                      <td colSpan={compared.length} className="hc-cq-same">
                        <span className="hc-cq-same__in">
                          {r.show ? r.show(compared[0]) : <span className="hc-small">{r.text(compared[0])}</span>}
                          <span className="hc-small hc-muted">{compared.length === 2 ? 'Both' : `All ${compared.length}`}</span>
                        </span>
                      </td>
                    )}
                    {!merged(r) && compared.map((q) => (
                      <td key={q.id} className={best(r, q) ? 'hc-proj-cmp__best' : undefined}>
                        {r.show ? r.show(q) : <span className="hc-small">{r.text(q)}</span>}
                        {r.place ? r.place(q) && <span className="hc-cq-place"><PlaceTag place={r.place(q)!} /></span> : best(r, q) && <span className="hc-proj-cmp__tag hc-small-bold">Best</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
            <tr className="hc-cq-end">
              <td />
              {compared.map((q) => (
                <td key={q.id}>
                  {buttons(q)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      </div>
      <p className="hc-small hc-muted">
        Places count every quote that’s still in. Best marks the strongest on the other rows, unless most of them tie. Vendors see their own places and how interested you look (opened, messaged, others declined), never another vendor’s name or price.
      </p>
    </Card>
  );

  const left = all.filter((q) => q.status === 'in' && !reviewed.includes(q.pro)).length;
  return (
    <div className="hc-proj-stack">
      <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-cmp-title">
        <div className="hc-proj-card-head">
          <div>
            <ExplainedTitle k="quote-compare">
              <h2 id="hc-proj-cmp-title" className="hc-large-bold">
                Quotes
              </h2>
            </ExplainedTitle>
            {all.length > 0 && (
              <p className="hc-small hc-muted">
                {[plural(all.length, 'quote'), open && (left ? `${left} not reviewed yet` : 'all reviewed'), all.length > MAX && `up to ${MAX} side by side`].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <div className="hc-proj-row hc-cq-tools">
            {all.length > 1 && <Select label="Sort by" value={sort} placeholder="" options={[...(pickName ? [{ value: 'best', label: 'Agent’s Pick First' }] : []), ...SORTS]} onValueChange={(x) => setSort(x as Sort)} />}
            {onTakes && (
              <Button variant="secondary" size="small" leadingIcon="agent" aria-haspopup="dialog" onClick={onTakes}>
                Agent’s Take
              </Button>
            )}
            {open && asked && (
              <Button variant="secondary" size="small" leadingIcon="plus" onClick={onMore}>
                Get More Quotes
              </Button>
            )}
          </div>
        </div>
        {all.length ? <ul className="hc-cq-cards">{list.map(card)}</ul> : <p className="hc-medium hc-muted">{asked ? 'No quotes yet. We’ll tell you when they come in.' : 'Approve the request to get quotes.'}</p>}
        {open && asked && waiting.length > 0 && (
          <div className="hc-cq-waiting">
            <Icon name="clock" size={20} />
            <p className="hc-small">
              <strong>{plural(waiting.length, 'more quote')} could still come in</strong>
              {p.quotesDue ? `, due ${p.quotesDue}` : ''}.
            </p>
            <Button variant="secondary" size="small" disabled={!toNudge.length} onClick={() => onNudgeAll(toNudge)}>
              {toNudge.length ? (waiting.length > 1 ? 'Nudge All' : 'Nudge') : 'Nudged Today'}
            </Button>
          </div>
        )}
      </Card>
      {table}
    </div>
  );
}
