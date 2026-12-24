import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { PRO } from '../../messages/store';
import { AnswerView } from '../../questions/Questions';
import { answerTo, questionsOn } from '../../questions/store';
import { feedbackText, feedbackTips } from '../../standing/feedback';
import { interestOf } from '../../standing/interest';
import { InterestMeter, PlaceTag } from '../../standing/parts';
import { ENOUGH_OTHERS, factorsOf, inTheRunning, ownStanding, placeOn } from '../../standing/rank';
import { PRO_NAME } from '../../standing/store';
import { agentPick } from '../homeowner/_project-parts';
import { adviceFor } from '../homeowner/_quote-advice';
import { readExtras } from '../homeowner/_task-attachments';
import { dayLabel } from '../homeowner/_tasks';
import { getProPlan, ProCard, ProKeyValues } from './_pro-signup';
import { useProLink } from './_pro-standing';
import { liveConvo, type LiveRequest } from './_pro-live';
import '../homeowner/_request-quotes.css';
import './_pro-live.css';

/** What a homeowner's request says, for the pro: used on the request (V09), the quote (V10) and the job (V12) */
function Item({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'is-wide' : undefined}>
      <dt className="hc-small hc-muted">{label}</dt>
      <dd className="hc-medium">{children}</dd>
    </div>
  );
}
export function TopList({ priorities }: { priorities: string[] }) {
  return (
    <ol className="hc-live-top">
      {priorities.map((f, i) => (
        <li key={f}>
          <span className="hc-rq-rank" aria-hidden>
            {i + 1}
          </span>
          {f}
        </li>
      ))}
    </ol>
  );
}

/** The request as the homeowner sent it. Never their budget; the notes for a visit only once it's booked */
export function RequestFacts({ r, booked }: { r: LiveRequest; booked?: boolean }) {
  const { p } = r;
  const notes = readExtras(p.extras).notes.trim();
  const photos = p.photos.filter((x) => x.phase === 'Reported');
  return (
    <>
      <dl className="hc-live-fields">
        <Item label="What They Need" wide>
          {p.description}
        </Item>
        {p.room !== '—' && <Item label="Where">{p.room}</Item>}
        <Item label="Kind of Work">{p.category}</Item>
        {p.facts.map((f) => (
          <Item key={f.id} label={f.q}>
            {f.a}
          </Item>
        ))}
        <Item label="Priority">{p.priority}</Item>
        {p.needBy && <Item label="Finish By">{dayLabel(p.needBy, true)}</Item>}
        {p.homeTimes.length > 0 && <Item label="When They’re Home">{p.homeTimes.join(' · ')}</Item>}
        {p.priorities.length > 0 && (
          <Item label="What Matters Most to Them" wide>
            <TopList priorities={p.priorities} />
          </Item>
        )}
        {notes && (
          <Item label="Notes" wide>
            {notes}
          </Item>
        )}
        {p.visitNotes && (
          <Item label="Before You Visit" wide>
            {booked ? p.visitNotes : 'They left notes for the visit. You see them once it’s booked.'}
          </Item>
        )}
      </dl>
      {photos.length > 0 && (
        <div className="hc-live-thumbs">
          {photos.map((x) => (
            <ImagePlaceholder key={x.id} label={x.label.replace(/^Your p/, 'P').replace(/^Your v/, 'V')} height={72} />
          ))}
        </div>
      )}
    </>
  );
}

/** How interested the homeowner looks, and what says so */
export function InterestCard({ r }: { r: LiveRequest }) {
  const i = interestOf(r.p, PRO_NAME);
  return (
    <ProCard title="Homeowner Interest" aside={<InterestMeter level={i.level} />}>
      <p className="hc-medium">{i.advice}</p>
      <ProKeyValues rows={i.signs.map((s) => ({ key: s.label, value: s.value }))} />
      <p className="hc-small hc-muted">A sign, not a promise. It updates as they look, write and decide.</p>
    </ProCard>
  );
}

/** Where the quote ranks on what matters most to them. Free shows the price only; Pro shows every one, overall and how to move up */
export function RankCard({ r }: { r: LiveRequest }) {
  const navigate = useNavigate();
  const link = useProLink();
  const { p, mine } = r;
  const all = inTheRunning(p.quotes);
  const others = all.length - 1;
  const pro = getProPlan() === 'pro';
  const [low, high] = adviceFor(p.title, p.description).range;
  const usual = mine.price! < low ? 'below' : mine.price! > high ? 'above' : 'in';
  const usualLine = `Your price is ${usual} the usual $${low.toLocaleString('en-US')}–$${high.toLocaleString('en-US')} for this job nearby.`;
  if (others < 1)
    return (
      <ProCard title="Where You Rank">
        <p className="hc-medium">You’re the only quote so far. Your places show here when another comes in.</p>
        <p className="hc-small hc-muted">{usualLine}</p>
      </ProCard>
    );
  const factors = factorsOf(p.priorities);
  const order = agentPick(p.quotes, p.priorities)?.order ?? [];
  const at = order.findIndex((q) => q.pro === PRO_NAME);
  const shown = pro ? factors : ['Price'];
  const tips = factors.flatMap((f) => ownStanding(f, mine, all).tip ?? []).slice(0, 2);
  return (
    <ProCard title="Where You Rank" aside={pro && at >= 0 ? <PlaceTag place={{ factor: 'Overall', at: at + 1, of: order.length, tied: false, same: false }} /> : undefined}>
      <p className="hc-small hc-muted">
        Compared with {plural(others, 'other quote')}
        {pro && p.priorities.length ? ', in the order that matters most to them.' : '.'}
      </p>
      <ol className="hc-places hc-places--own">
        {shown.map((f) => {
          const place = placeOn(f, mine, all);
          const rank = p.priorities.indexOf(f) + 1;
          return (
            <li key={f}>
              {rank > 0 && (
                <span className="hc-rq-rank" aria-label={`Their number ${rank}`}>
                  {rank}
                </span>
              )}
              <div>
                <span className="hc-medium-semibold">{f}</span>
                <span className="hc-small">{ownStanding(f, mine, all).line}</span>
              </div>
              {place && <PlaceTag place={place} />}
            </li>
          );
        })}
      </ol>
      <p className="hc-small">{usualLine}</p>
      {pro && tips.length > 0 && r.state === 'quoted' && (
        <div>
          <p className="hc-medium-semibold">What Could Move You Up</p>
          <ul className="hc-tips">
            {tips.map((t) => (
              <li key={t} className="hc-medium">
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!pro && (
        <div className="hc-feedback__preview">
          <p className="hc-medium-semibold">See your place on everything they care about</p>
          <p className="hc-small">Pro shows {factors.filter((f) => f !== 'Price').join(', ')} and your place overall, with what could move you up.</p>
          <Button variant="secondary" size="small" onClick={() => navigate(link('V54'))}>
            Upgrade to Pro
          </Button>
        </div>
      )}
      <p className="hc-small hc-muted">Other vendors’ names and prices stay private.{others < ENOUGH_OTHERS ? ` You see how you compare with the average once there are ${ENOUGH_OTHERS} other quotes.` : ''}</p>
    </ProCard>
  );
}

/** What the homeowner decided or said about the quote, with what to do about it */
export function OutcomeBanner({ r, onOpenJob }: { r: LiveRequest; onOpenJob: () => void }) {
  const f = r.p.mine.feedback?.[PRO_NAME];
  if (r.state === 'won')
    return (
      <Banner tone="success" title="They chose you">
        {r.p.visit ? `The visit is booked for ${r.p.visit.when}. ` : ''}What they told you and what you agreed to are on the job.{' '}
        <Button size="small" onClick={onOpenJob}>
          Open the Job
        </Button>
      </Banner>
    );
  if (r.state === 'closed') return <Banner tone="info" title="They closed this request">{r.p.quotes.some((q) => q.status === 'chosen') ? 'They chose someone before you sent a quote.' : 'No one was chosen.'}</Banner>;
  if (r.state !== 'lost' && r.state !== 'declined' && !r.behind) return null;
  const tips = f ? feedbackTips(f) : [];
  return (
    <ProCard title={r.state === 'declined' ? 'They Declined Your Quote' : r.state === 'lost' ? 'They Chose Someone Else' : 'They Said Your Quote Is Behind'} aside={<StatusPill label={r.state === 'quoted' ? 'Still open' : 'Closed'} tone={r.state === 'quoted' ? 'warning' : 'neutral'} />}>
      <div>
        <p className="hc-small hc-muted">Why</p>
        <p className="hc-medium">“{f ? feedbackText(f) : (liveConvo(r.ref)?.reason ?? 'We went with another pro this time.')}”</p>
      </div>
      {tips.length > 0 && (
        <div>
          <p className="hc-medium-semibold">{r.state === 'quoted' ? 'What You Can Do Now' : 'What to Try Next Time'}</p>
          <ul className="hc-tips">
            {tips.map((t) => (
              <li key={t} className="hc-medium">
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}
      {r.state === 'quoted' && <p className="hc-small hc-muted">Change your quote below and send it again. They’re told, and it goes back in front of them.</p>}
    </ProCard>
  );
}

/** The job: what this pro said to the homeowner's questions before they were chosen */
export function AgreedCard({ r }: { r: LiveRequest }) {
  const list = questionsOn(r.ref).flatMap((x) => (answerTo(r.ref, x.id, PRO) ? [{ x, a: answerTo(r.ref, x.id, PRO)! }] : []));
  if (!list.length) return null;
  return (
    <ProCard title="What You Agreed To">
      <p className="hc-small hc-muted">Your answers from the quote. The homeowner has the same list on their project.</p>
      <ol className="hc-qa-list">
        {list.map(({ x, a }) => (
          <li key={x.id}>
            <p className="hc-medium-semibold">{x.text}</p>
            <AnswerView a={a} side="pro" />
          </li>
        ))}
      </ol>
    </ProCard>
  );
}
