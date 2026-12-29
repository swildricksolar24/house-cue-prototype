import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { Flyout } from '../../shells/Flyout';
import { EstimateDialog, OwnPlanDialog, PaidDialog } from './_budget-dialogs';
import { costOf, editEstimate, inTime, itemWords, lifeText, removeOwn, takeOut, type BudgetItem, type Spent } from './_budget-plan';
import { Fact, GlanceCard, GlanceTitle, NeedsCard, type Attention, type GlanceNav } from './_glance';
import { homeTab, itemPath } from './_home-links';
import { brandAndModel } from './_item-facts';
import { projectPath, quotePath } from './_project-parts';
import { setItemQuiet, useItemQuiet } from './_quiet';
import { dayLabel, daysBetween, linkKey, linkType, money, TODAY } from './_tasks';

/**
 * Review change (Budget): one of the agent's estimates, a service plan or a plan of your own, in a flyout over the plan
 * (projects, quotes, bills and tasks open the flyout they have everywhere else). An estimate says where its year and cost
 * come from, and the rebate you'd get by doing it sooner; change it, take it out, or ask for quotes.
 */
const TONE = { Booked: 'info', Quote: 'info', Bill: 'neutral', Task: 'neutral', Estimate: 'warning', 'My Plan': 'success' } as const;
export const KindPill = ({ kind }: { kind: BudgetItem['kind'] }) => <StatusPill label={kind} tone={TONE[kind]} />;

const monthYear = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

export function BudgetFlyout({ i, fresh, nav, onSaid, onClose }: { i: BudgetItem; fresh: boolean; nav: GlanceNav; /** It left the plan: said on the page */ onSaid: (message: string) => void; onClose: () => void }) {
  const flow = useFlow();
  const navigate = useNavigate();
  const quiet = useItemQuiet();
  const [dialog, setDialog] = useState<null | 'edit' | 'paid'>(null);
  /** What just happened, on which one: moving on leaves it behind */
  const [note, setNote] = useState<{ on: string; text: string } | null>(null);
  const say = (text: string) => (setDialog(null), setNote({ on: i.id, text }));
  const leave = (text: string) => (onSaid(text), onClose());

  const { item, mine, quote, rebate } = i;
  const name = item && itemWords(item.name);
  const months = Math.max(1, Math.round(daysBetween(TODAY, i.day) / 30.4));
  const getQuotes = () => flow.go('C13', `?from=jobs${item ? `&item=${encodeURIComponent(item.id)}` : ''}&title=${encodeURIComponent(item ? `Replace the ${name}` : i.title)}`);
  const soon = rebate && { year: Number(rebate.ends.slice(0, 4)), month: Number(rebate.ends.slice(5, 7)) };

  // The rebate, while doing it sooner would get it: snoozed or ignored, the estimate stays as it is
  const quietId = rebate && `budget:${rebate.id}`;
  const offer: Attention[] =
    rebate && !inTime(i)
      ? [
          {
            key: rebate.id,
            tone: 'info',
            icon: 'dollar-sign',
            title: `Do it by ${dayLabel(rebate.ends, true)} and get ${money(rebate.amount)} back`,
            detail: `${rebate.from} pays this on a new ${name}. After that day you pay the full price.`,
            actions: (
              <Button variant="secondary" size="small" onClick={() => (editEstimate(fresh, i.id, { amount: i.amount === i.was!.amount ? undefined : i.amount, ...soon! }), say(`Moved to ${monthYear(rebate.ends)}. ${money(rebate.amount)} comes off.`))}>
                Move It to {monthYear(rebate.ends)}
              </Button>
            ),
            quiet: { id: quietId!, text: `${money(rebate.amount)} back on a new ${name}`, leave: 'The estimate stays as it is.', now: quiet[quietId!], set: (q) => setItemQuiet(quietId!, q) },
          },
        ]
      : [];

  const why: ReactNode = item && (
    <ul className="hc-budget-why">
      <li>
        <Icon name="clock" size={20} />
        <span>
          Your {name} is from {item.installed}, and most last {lifeText(item)}. Being ready by {i.was!.year} means it won’t catch you out.
        </span>
      </li>
      <li>
        <Icon name="dollar-sign" size={20} />
        <span>{quote?.low !== undefined ? `${money(quote.low)} is ${quote.received > 1 ? 'the lowest quote' : 'the one quote'} you have for it now.` : `${money(i.was!.amount)} is a typical price near you for one like yours, installed.`}</span>
      </li>
    </ul>
  );

  return (
    <>
      <Flyout
        label={`${i.title}, in your budget`}
        head={
          <GlanceTitle title={i.title} line={i.line}>
            <KindPill kind={i.kind} />
          </GlanceTitle>
        }
        {...nav}
        notice={note?.on === i.id && <Banner tone="success" title={note.text} onClose={() => setNote(null)}>{null}</Banner>}
        footer={
          <>
            {item ? (
              <Button variant="secondary" onClick={() => navigate(itemPath(item.id))}>
                Open Appliance
              </Button>
            ) : (
              i.to && (
                <Button variant="secondary" onClick={() => flow.go(i.to!)}>
                  Visit Full Page
                </Button>
              )
            )}
            {(item || mine) && !quote && !mine?.repeat && (
              <Button variant="secondary" leadingIcon="quote" aria-haspopup="dialog" onClick={getQuotes}>
                Request Quotes
              </Button>
            )}
            {quote && (
              <Button variant="secondary" leadingIcon="quote" onClick={() => navigate(quotePath(quote.id, 'property'))}>
                Open Quote
              </Button>
            )}
          </>
        }
        onClose={onClose}
      >
        <GlanceCard title={i.when}>
          <p className="hc-h3 hc-budget-price">
            {i.repeat ? `${money(i.amount)} ${i.repeat.unit === 'month' ? 'a month' : 'a year'}` : money(costOf(i))}
            {inTime(i) && (
              <span className="hc-medium hc-muted">
                {money(i.amount)} less {money(rebate!.amount)} back
              </span>
            )}
          </p>
          {i.save && months > 2 && costOf(i) >= 500 && <p className="hc-medium hc-muted">About {money(Math.ceil(costOf(i) / months))} a month if you start saving for it now.</p>}
          {i.repeat && <p className="hc-medium hc-muted">{money(i.repeat.unit === 'month' ? i.amount * 12 : i.amount)} over a year.</p>}
          {i.edited && (
            <p className="hc-small hc-muted">
              You changed this. The estimate was {money(i.was!.amount)}, about {i.was!.year}.{' '}
              <Button variant="link" size="small" onClick={() => (editEstimate(fresh, i.id, null), say('Back to the estimate.'))}>
                Go Back to It
              </Button>
            </p>
          )}
          {(item || mine) && (
            <div className="hc-apf-actions">
              <Button variant="secondary" size="small" leadingIcon="edit" aria-haspopup="dialog" onClick={() => setDialog('edit')}>
                {mine ? 'Edit' : 'Change Year or Cost'}
              </Button>
              {mine && !mine.repeat && (
                <Button variant="secondary" size="small" leadingIcon="check" aria-haspopup="dialog" onClick={() => setDialog('paid')}>
                  Mark as Paid
                </Button>
              )}
              <Button variant="secondary" size="small" leadingIcon="delete" onClick={() => (mine ? (removeOwn(fresh, i.id), leave(`Removed ${i.title}.`)) : (takeOut(fresh, i.id, true), leave(`Took out “${i.title}”.`)))}>
                {mine ? 'Remove' : 'Take It Out'}
              </Button>
            </div>
          )}
        </GlanceCard>

        {offer.length > 0 && <NeedsCard title="A Way to Save" items={offer} calm={null} />}
        {inTime(i) && (
          <GlanceCard title={`${money(rebate!.amount)} Back from ${rebate!.from}`}>
            <p className="hc-medium">Have it done by {dayLabel(rebate!.ends, true)}, then send in: {rebate!.needs.replace(/^The /, 'the ').replace(/^Proof/, 'proof')}. Your agent can put the claim together.</p>
            <div className="hc-apf-actions">
              <Button variant="secondary" size="small" onClick={() => flow.go('C68')}>
                See the Claim
              </Button>
            </div>
          </GlanceCard>
        )}

        {quote && (
          <GlanceCard title="Getting Quotes">
            <p className="hc-medium">
              {quote.received} of {quote.asked} in{quote.low !== undefined && `, from ${money(quote.low)}`}
              {quote.expires && `. Prices end ${quote.expires}`}.
            </p>
          </GlanceCard>
        )}

        {why && <GlanceCard title="Where This Comes From">{why}</GlanceCard>}

        {(item || mine) && (
          <GlanceCard title="Overview">
            <dl className="hc-apf-facts">
              {item && (
                <>
                  <Fact label="Appliance" value={item.name} />
                  <Fact label="Model" value={Object.values(brandAndModel(fresh, item)).filter(Boolean).join(' ') || 'Not added'} />
                  <Fact label="Where" value={item.where} />
                  <Fact label="Installed" value={item.installed} />
                </>
              )}
              {mine && <Fact label="How Often" value={mine.repeat === 'month' ? 'Every month' : mine.repeat === 'year' ? 'Every year' : 'Once'} />}
              {mine?.links.map((l) => (
                <Fact
                  key={linkKey(l)}
                  label={linkType(l)}
                  value={
                    <Button variant="link" size="small" onClick={() => navigate(l.to)}>
                      {l.title}
                    </Button>
                  }
                />
              ))}
              {mine?.notes && <Fact wide label="Notes" value={mine.notes} />}
            </dl>
          </GlanceCard>
        )}
        {i.to === 'C70' && (
          <GlanceCard title="Overview">
            <dl className="hc-apf-facts">
              <Fact label="Covers" value="Two AC visits a year" />
              <Fact label="Next Visit" value="Mar 4, 2027" />
              <Fact label="Next Payment" value={i.when} />
            </dl>
          </GlanceCard>
        )}
      </Flyout>
      {/* Beside the flyout, not in it: its arrow keys and Esc stay out of the pop-ups */}
      {dialog === 'edit' && (mine ? <OwnPlanDialog fresh={fresh} was={mine} onDone={say} onCancel={() => setDialog(null)} /> : <EstimateDialog fresh={fresh} i={i} onDone={say} onCancel={() => setDialog(null)} />)}
      {dialog === 'paid' && mine && <PaidDialog fresh={fresh} p={mine} onDone={leave} onCancel={() => setDialog(null)} />}
    </>
  );
}

/** Spent This Year: what's behind the total, newest first, each opening its project or task */
export function SpentFlyout({ spent, year, next, onTask, onClose }: { spent: Spent[]; year: number; /** The next 12 months, beside it */ next: number; onTask: (id: string) => void; onClose: () => void }) {
  const navigate = useNavigate();
  const flow = useFlow();
  const total = spent.reduce((n, s) => n + s.amount, 0);
  return (
    <Flyout
      label={`Spent in ${year}`}
      title={`Spent in ${year}`}
      footer={
        <Button variant="secondary" onClick={() => navigate(homeTab('jobs', '&list=closed'))}>
          See Past Projects
        </Button>
      }
      onClose={onClose}
    >
      <GlanceCard title="So Far This Year">
        <p className="hc-h3 hc-budget-price">{money(total)}</p>
        <p className="hc-medium hc-muted">Your plan for the next 12 months is {money(next)}.</p>
      </GlanceCard>
      <GlanceCard title="What It Went On">
        <ul className="hc-apf-list">
          {spent.map((s) => {
            const inside = (
              <>
                <span className="hc-budget-spent__text">
                  <span className="hc-medium-semibold">{s.title}</span>
                  <span className="hc-small hc-muted">{[s.label, s.line].join(' · ')}</span>
                </span>
                <span className="hc-medium-semibold">{money(s.amount)}</span>
              </>
            );
            const go = s.project ? () => navigate(projectPath(s.project!, 'property')) : s.task ? () => onTask(s.task!) : undefined;
            return (
              <li key={s.id}>
                {go ? (
                  <button type="button" className="hc-apf-row hc-budget-spent hc-focus-ring" onClick={go}>
                    {inside}
                  </button>
                ) : (
                  <div className="hc-apf-row hc-budget-spent">{inside}</div>
                )}
              </li>
            );
          })}
        </ul>
      </GlanceCard>
      <GlanceCard title="Saved This Year">
        <div className="hc-apf-waiting">
          <p className="hc-medium">$86 back on a warranty claim</p>
          <Button variant="secondary" size="small" onClick={() => flow.go('C51')}>
            See Savings
          </Button>
        </div>
      </GlanceCard>
    </Flyout>
  );
}
