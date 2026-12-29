import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { ExplainedTitle } from '../../shells/Explainer';
import { FeedbackLine, type FeedbackOn } from './_agent-feedback';
import { projectMoney as money, setProjectState, type ChangeOrder, type Project, type ScopeItem } from './_project-data';
import { canWrite, checkOn, record, rightChecks, spendLimit, takeOnChange } from './_project-watch';
import { tellVendors } from './_request-changes';
import { adviceFor } from './_quote-advice';
import { visitsOf } from './_visits';
import './_project-agent.css';

/**
 * Review change (projects your agent watches, _project-watch.ts): the Work and Payments cards your agent has a say in: what
 * it sees in each photo, how you'll know it was done right, extra charges and whether they're fair, putting a problem
 * right, and the price against what you agreed.
 */
type Pad = 'medium' | 'large';

/** Under a finished item: what your agent sees, and a way to get a photo */
export function AgentCheck({ p, s, onAskPhoto }: { p: Project; s: ScopeItem; onAskPhoto: () => void }) {
  const c = checkOn(p, s);
  return (
    <div className={`hc-pa-see hc-pa-see--${c.kind}`}>
      <p className="hc-small">
        <Icon name={c.kind === 'look' ? 'warning' : 'agent'} size={16} />
        <span>{c.text}</span>
      </p>
      {c.kind !== 'good' && canWrite(p) && p.mine.proof?.[s.id] !== 'asked' && (
        <Button variant="secondary" size="small" onClick={onAskPhoto} aria-label={`Ask for a photo: ${s.text}`}>
          Ask for a Photo
        </Button>
      )}
    </div>
  );
}

/** Your agent's checks for this kind of work and your own; the pro sees them too */
export function RightCard({ p, padding }: { p: Project; padding: Pad }) {
  const [text, setText] = useState('');
  const list = rightChecks(p);
  const on = p.mine.right ?? [];
  const ready = p.phase >= 4 || p.outside;
  const signed = p.stage === 'done';
  const goals = (checks: string[]) => setProjectState(p.id, (s) => ({ ...s, goals: { ...s.goals, checks } }));
  const own = p.mine.goals?.checks ?? [];
  const add = () => {
    const t = text.trim();
    if (t && !list.some((x) => x.text.toLowerCase() === t.toLowerCase())) goals([...own, t]);
    setText('');
  };
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pa-right">
      <div className="hc-proj-card-head">
        <ExplainedTitle k="project-right">
          <h2 id="hc-pa-right" className="hc-large-bold">
            How You’ll Know It Was Done Right
          </h2>
        </ExplainedTitle>
        <span className="hc-small hc-muted">
          {list.filter((x) => on.includes(x.text)).length} of {list.length} checked
        </span>
      </div>
      <p className="hc-small hc-muted">{signed ? 'What to look for if you’re ever unsure.' : ready ? 'Try each one yourself. A photo can’t tell you everything.' : 'Try these once the work is done.'}{!signed && canWrite(p) ? ` ${p.pro!.name} sees this list too.` : ''}</p>
      <ul className="hc-pa-checks">
        {list.map((x) => (
          <li key={x.text}>
            <Checkbox disabled={!ready} checked={on.includes(x.text)} onChange={() => setProjectState(p.id, (s) => ({ ...s, right: on.includes(x.text) ? on.filter((y) => y !== x.text) : [...on, x.text] }))} label={x.text} />
            {x.own && !signed && <Button variant="tertiary" size="small" icon="delete" aria-label={`Remove: ${x.text}`} title="Remove" onClick={() => goals(own.filter((y) => y !== x.text))} />}
          </li>
        ))}
      </ul>
      {!signed && (
        <form className="hc-pa-add" onSubmit={(e) => (e.preventDefault(), add())}>
          <Input label="Add Your Own Check" placeholder="e.g. Paint touched up where it was sanded" value={text} onValueChange={setText} />
          <Button type="submit" variant="secondary" disabled={!text.trim()}>
            Add
          </Button>
        </form>
      )}
    </Card>
  );
}

const CHANGE_PILL = { Approved: 'success', Declined: 'neutral', 'Waiting on you': 'warning' } as const;
/** Extra work the pro asked for: what your agent makes of it, then yes, no or a question */
/** Yes or no to an extra charge, on its page or its flyout. Returns what to say */
export function answerChange(p: Project, label: string, answer: 'Approved' | 'Declined'): string {
  if (canWrite(p)) tellVendors(p, [`${answer} the change: ${label}.`]);
  record(p, { by: 'you', title: `${answer} the change: ${label}` }, (s) => ({ ...s, changes: { ...(s.changes ?? {}), [label]: answer } }));
  return answer === 'Approved' ? 'Approved. The pro can carry on.' : 'Declined. The pro finishes the work you agreed.';
}

export function ChangeCard({ p, c, padding, onAnswer, onAsk, onFeedback }: { p: Project; c: ChangeOrder; padding: Pad; onAnswer: (answer: 'Approved' | 'Declined') => void; onAsk: () => void; onFeedback: (on: FeedbackOn) => void }) {
  const open = c.status === 'Waiting on you';
  const take = takeOnChange(p, c);
  const waiting = c.asked && !c.reply;
  const price = c.amount ? `${money(c.amount)} more` : 'No extra charge';
  return (
    <Card padding={padding} gap={3} aria-label={`Change: ${c.label}`} className={open ? 'hc-pa-change' : undefined}>
      <div className="hc-proj-card-head">
        <h2 className="hc-large-bold">
          {c.label}, {price.toLowerCase()}
        </h2>
        <StatusPill label={c.status} tone={CHANGE_PILL[c.status]} />
      </div>
      {c.why && (
        <p className="hc-medium">
          {p.pro?.name}: “{c.why}”
        </p>
      )}
      {open && (
        <>
          <dl className="hc-proj-money">
            <div>
              <dt className="hc-small hc-muted">Price now</dt>
              <dd className="hc-h4">{money(p.total)}</dd>
            </div>
            <div>
              <dt className="hc-small hc-muted">If you say yes</dt>
              <dd className="hc-h4">{money(p.total + c.amount)}</dd>
            </div>
          </dl>
          {!p.selfRun && (
            <div className="hc-pa-take">
              <div className="hc-pa-head">
                <Icon name="agent" size={20} />
                <h3 className="hc-medium-semibold">My Take: {take.short}</h3>
              </div>
              <ul className="hc-pf-bullets">
                {take.why.map((x) => (
                  <li key={x} className="hc-medium">
                    <Icon name={/already on the work|over your|a lot/.test(x) ? 'warning' : 'check'} size={20} /> {x}
                  </li>
                ))}
              </ul>
              <p className="hc-small">{take.ifNo}</p>
            </div>
          )}
          {c.reply && (
            <p className="hc-medium">
              Their answer: “{c.reply}”{c.was !== undefined && <span className="hc-muted"> It was {money(c.was)}.</span>}
            </p>
          )}
          <div className="hc-proj-row">
            <Button variant={take.lean === 'Approve' || p.selfRun ? 'primary' : 'secondary'} onClick={() => onAnswer('Approved')}>
              {c.amount ? `Approve ${money(c.amount)}` : 'Approve'}
            </Button>
            {canWrite(p) && !c.reply && !p.selfRun && (
              <Button variant={take.lean === 'Ask First' ? 'primary' : 'secondary'} leadingIcon="agent" disabled={waiting} onClick={onAsk}>
                {waiting ? 'Waiting for Their Answer' : 'Have My Agent Ask'}
              </Button>
            )}
            <Button variant="tertiary" className="hc-qv-decline" onClick={() => onAnswer('Declined')}>
              Decline
            </Button>
          </div>
          {!p.selfRun && <FeedbackLine p={p} on={`change:${c.label}`} onFeedback={onFeedback} />}
        </>
      )}
      {c.status === 'Approved' && <p className="hc-small hc-muted">{c.amount ? `Added to the price, now ${money(p.total)}.` : 'Done as part of the price you agreed.'}</p>}
      {c.status === 'Declined' && <p className="hc-small hc-muted">They finish the work you agreed, at the price you agreed.</p>}
    </Card>
  );
}

/** Payment's frozen: what happens, by when, and your part in it */
export function FixCard({ p, padding, onFixed, onStillWrong, onCheckIn, onSupport }: { p: Project; padding: Pad; onFixed: () => void; onStillWrong: () => void; onCheckIn: () => void; onSupport: () => void }) {
  // The visit they come back for, once there is one
  const back = visitsOf(p).find((v) => v.fix && v.status !== 'Done');
  const steps = [
    { t: 'You reported it', d: p.mine.problem ? `“${p.mine.problem}”` : 'It still isn’t right after the repair', done: true },
    { t: `${money(p.money.held)} is frozen`, d: 'Nothing goes to the pro until you say it’s fixed', done: true },
    { t: `${p.pro?.name ?? 'The pro'} comes back`, d: p.mine.saysFixed ? 'They say they’ve been back and put it right' : back ? `${back.isNew ? (back.ask?.by === 'pro' ? 'They asked to come ' : 'You asked for ') : ''}${back.when}, at no charge` : 'By Nov 20, at no charge', done: !!p.mine.saysFixed },
    { t: 'You check it again', d: p.phase < 4 ? 'Then they carry on, or say it’s still wrong' : 'Then sign off, or say it’s still wrong', done: false },
    { t: 'HouseCue support steps in', d: p.mine.support ? 'You asked them to look now' : 'Only if the pro doesn’t come back in time, or you ask', done: !!p.mine.support },
  ];
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pa-fix">
      <h2 id="hc-pa-fix" className="hc-large-bold">
        Fix Plan
      </h2>
      {p.mine.wants && <p className="hc-medium">You asked for: {p.mine.wants}.</p>}
      <ol className="hc-proj-flow">
        {steps.map((s) => (
          <li key={s.t} className={`hc-proj-flow__step hc-proj-flow__step--${s.done ? 'done' : 'upcoming'}`}>
            <span className="hc-proj-flow__dot" aria-hidden>
              {s.done && <Icon name="check" size={16} />}
            </span>
            <div>
              <p className="hc-medium-semibold">{s.t}</p>
              <p className="hc-small hc-muted">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="hc-proj-row">
        <Button onClick={onFixed}>It’s Fixed</Button>
        {p.mine.saysFixed ? (
          <Button variant="secondary" onClick={onStillWrong}>
            Still Wrong
          </Button>
        ) : back ? null : (
          <Button variant="secondary" disabled={p.mine.checkin === 'asked'} onClick={onCheckIn}>
            {p.mine.checkin === 'asked' ? 'Waiting for Their Reply' : 'Ask When They’re Coming'}
          </Button>
        )}
        {!p.mine.support && (
          <Button variant="secondary" onClick={onSupport}>
            Get HouseCue Support
          </Button>
        )}
      </div>
    </Card>
  );
}

/** Payments: what you agreed, each change since, and what could still move it */
export function PriceCard({ p, padding, onLimit, onFeedback }: { p: Project; padding: Pad; onLimit: () => void; onFeedback: (on: FeedbackOn) => void }) {
  if (!p.price) return null;
  const limit = spendLimit(p);
  const raises = adviceFor(p.title, p.description).raises;
  const toCome = !p.closed && p.phase < 4;
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-pa-price">
      <div className="hc-proj-card-head">
        <h2 id="hc-pa-price" className="hc-large-bold">
          The Price So Far
        </h2>
        {!p.closed && (
          <Button variant="secondary" size="small" leadingIcon="flag" onClick={onLimit}>
            {limit === undefined ? 'Set a Limit' : 'Change Limit'}
          </Button>
        )}
      </div>
      <table className="hc-proj-invoice">
        <tbody>
          <tr>
            <th scope="row" className="hc-medium">
              Price you agreed
            </th>
            <td className="hc-medium">{money(p.price)}</td>
          </tr>
          {p.changeOrders.map((c) => (
            <tr key={c.label}>
              <th scope="row" className="hc-medium">
                {c.label} <span className="hc-small hc-muted">· {c.status}</span>
              </th>
              <td className="hc-medium">{c.status === 'Declined' ? <s className="hc-muted">{money(c.amount)}</s> : `+${money(c.amount)}`}</td>
            </tr>
          ))}
          <tr className="hc-proj-invoice__total">
            <th scope="row" className="hc-medium-semibold">
              Total you’ve approved
            </th>
            <td className="hc-medium-semibold">{money(p.total)}</td>
          </tr>
        </tbody>
      </table>
      {limit !== undefined && (
        <div className="hc-proj-progress">
          <div className="hc-proj-progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(p.total, limit)} aria-label="Price against your limit">
            <span className={p.total > limit ? 'hc-pa-over' : undefined} style={{ width: `${Math.min(100, (p.total / limit) * 100)}%` }} />
          </div>
          <span className="hc-small hc-muted">{p.total > limit ? `${money(p.total - limit)} over your ${money(limit)} limit` : `${money(limit - p.total)} left of your ${money(limit)} limit. The pro doesn’t see it.`}</span>
        </div>
      )}
      {toCome && !p.selfRun && (
        <div className="hc-pa-side">
          <h3 className="hc-medium-semibold">What Could Still Raise the Price</h3>
          <ul className="hc-pf-bullets">
            {raises.map((r) => (
              <li key={r} className="hc-medium">
                <Icon name="dollar-sign" size={20} /> {r}
              </li>
            ))}
          </ul>
          <p className="hc-small hc-muted">{p.payDirect ? 'Agree any extra with them in writing before they start it.' : 'None of these can be charged without your OK.'}</p>
          <FeedbackLine p={p} on="raise" onFeedback={onFeedback} />
        </div>
      )}
    </Card>
  );
}
